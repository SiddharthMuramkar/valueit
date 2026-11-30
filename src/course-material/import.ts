// The import: reads a passage list from the private bucket, prepares a new
// version of the Topic's course material, with a vector for each passage's
// text, checks it in full, then publishes it in one step. Until that step, the
// Topic's previous version stays current. Only the owner starts one, through
// `src/access/access.ts`.

import { isDeepStrictEqual } from "node:util";
import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { modelPath } from "@/ai-services/ai-services";
import { passageSetting } from "@/ai-services/embedding-settings";
import { database } from "@/db/database";
import {
  materialPassages,
  materialVersions,
  passages,
  sourceFiles,
} from "@/db/schema";
import { passageDigest, sha256 } from "./passage";
import {
  type ListedPassage,
  type PassageList,
  readPassageList,
} from "./passage-list";
import { type HeldPassage, passagesHeld } from "./passages";
import { FileRefused, readSourceFile, type SourceFile } from "./source-files";

export type ImportOutcome =
  | { outcome: "published"; versionId: string }
  | { outcome: "already published"; versionId: string }
  | { outcome: "refused"; versionId: string; problems: string[] };

/** One import of a passage list, as the admin page lists it. */
export type Import = {
  versionId: string;
  listFile: Pick<SourceFile, "name" | "digest">;
  topic: string | null;
  startedAt: Date;
  publishedAt: Date | null;
  problems: string[] | null;
  passages: number;
};

class ImportRefused extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join("\n"));
  }
}

/**
 * Imports a passage list. Importing a list that is already published changes
 * nothing. A list that was refused, or stopped halfway, is prepared again from
 * the start.
 */
export async function importMaterial(
  listFile: SourceFile,
): Promise<ImportOutcome> {
  const db = database();
  await db
    .insert(materialVersions)
    .values({ listFileId: listFile.id })
    .onConflictDoNothing();
  const [version] = await db
    .select()
    .from(materialVersions)
    .where(eq(materialVersions.listFileId, listFile.id));
  if (version.publishedAt) {
    return { outcome: "already published", versionId: version.id };
  }

  try {
    await startAgain(version.id);
    const list = await readList(listFile);
    await db
      .update(materialVersions)
      .set({ topic: list.topic })
      .where(eq(materialVersions.id, version.id));
    await prepare(version.id, list);
    await checkInFull(version.id, list);
    await publish(version.id, list.passages.length);
    return { outcome: "published", versionId: version.id };
  } catch (error) {
    const problems =
      error instanceof ImportRefused
        ? error.problems
        : error instanceof FileRefused
          ? [error.message]
          : [`The import stopped: ${(error as Error).message}`];
    await db
      .update(materialVersions)
      .set({ problems })
      .where(
        and(
          eq(materialVersions.id, version.id),
          isNull(materialVersions.publishedAt),
        ),
      );
    return { outcome: "refused", versionId: version.id, problems };
  }
}

/** Every import, newest first. */
export async function imports(): Promise<Import[]> {
  const db = database();
  const held = db
    .select({
      versionId: materialPassages.versionId,
      passages: count().as("passages"),
    })
    .from(materialPassages)
    .groupBy(materialPassages.versionId)
    .as("held");
  const found = await db
    .select({
      versionId: materialVersions.id,
      listName: sourceFiles.name,
      listDigest: sourceFiles.digest,
      topic: materialVersions.topic,
      startedAt: materialVersions.startedAt,
      publishedAt: materialVersions.publishedAt,
      problems: materialVersions.problems,
      passages: held.passages,
    })
    .from(materialVersions)
    .innerJoin(sourceFiles, eq(sourceFiles.id, materialVersions.listFileId))
    .leftJoin(held, eq(held.versionId, materialVersions.id))
    .orderBy(desc(materialVersions.startedAt));
  return found.map(({ listName, listDigest, passages, ...each }) => ({
    ...each,
    listFile: { name: listName, digest: listDigest },
    passages: passages ?? 0,
  }));
}

/** Sets aside whatever an earlier run of this import prepared. */
async function startAgain(versionId: string) {
  const db = database();
  await db.batch([
    db
      .delete(materialPassages)
      .where(eq(materialPassages.versionId, versionId)),
    db
      .update(materialVersions)
      .set({ topic: null, problems: null, startedAt: sql`now()` })
      .where(eq(materialVersions.id, versionId)),
  ]);
}

async function readList(listFile: SourceFile): Promise<PassageList> {
  const reading = readPassageList(await readSourceFile(listFile));
  if (!reading.ok) throw new ImportRefused(reading.problems);
  return reading.list;
}

/**
 * Prepares the version one source file at a time: the file's bytes are checked
 * against its digest, then its passages are kept and labelled for this version.
 * A passage already kept, unchanged, is labelled again rather than copied.
 */
async function prepare(versionId: string, list: PassageList) {
  const db = database();
  const named = [...new Set(list.passages.map(({ source }) => source))];
  const onList = await db
    .select()
    .from(sourceFiles)
    .where(inArray(sourceFiles.digest, named));
  const missing = list.passages.flatMap(({ reference, source }, index) =>
    onList.some(({ digest }) => digest === source)
      ? []
      : [
          `Passage ${index + 1} (${reference}): it names a file that is not on the private list, ${source}.`,
        ],
  );
  if (missing.length > 0) throw new ImportRefused(missing);

  // In the order the list first names each file.
  const files = named.flatMap((digest) =>
    onList.filter((file) => file.digest === digest),
  );
  for (const file of files) {
    await readSourceFile(file);
    const fromFile = list.passages.filter(
      ({ source }) => source === file.digest,
    );
    const kept = fromFile.map((passage) => keptAs(passage, file));
    const vectors = await vectorsFor(kept);
    await db
      .insert(passages)
      .values(
        kept.map((passage) => {
          const embedding = vectors.get(passage.textHash);
          return embedding
            ? { ...passage, embeddingModel: passageSetting.model, embedding }
            : passage;
        }),
      )
      .onConflictDoUpdate({
        target: passages.digest,
        set: {
          embeddingModel: sql`excluded.embedding_model`,
          embedding: sql`excluded.embedding`,
        },
        setWhere: isNull(passages.embedding),
      });
    const ids = new Map(
      (
        await db
          .select({ digest: passages.digest, id: passages.id })
          .from(passages)
          .where(
            inArray(
              passages.digest,
              kept.map(({ digest }) => digest),
            ),
          )
      ).map(({ digest, id }) => [digest, id]),
    );
    await db
      .insert(materialPassages)
      .values(
        fromFile.map(({ reference, lessons }, index) => {
          const passageId = ids.get(kept[index].digest);
          if (!passageId) throw new Error(`${reference} was not kept`);
          return { versionId, passageId, lessons };
        }),
      )
      .onConflictDoNothing();
  }
}

type KeptPassage = ReturnType<typeof keptAs>;

/**
 * A vector for each text, by its hash, among the passages not yet kept with
 * one. A text already embedded, for any passage, keeps the vector it has:
 * only text never embedded is sent to Voyage, and only its text.
 */
async function vectorsFor(kept: KeptPassage[]): Promise<Map<string, number[]>> {
  const db = database();
  const withVectors = await db
    .select({ digest: passages.digest })
    .from(passages)
    .where(
      and(
        inArray(
          passages.digest,
          kept.map(({ digest }) => digest),
        ),
        embeddedBy(passageSetting.model),
      ),
    );
  const needed = kept.filter(
    ({ digest }) => !withVectors.some((each) => each.digest === digest),
  );
  if (needed.length === 0) return new Map();

  const reused = await db
    .selectDistinctOn([passages.textHash], {
      textHash: passages.textHash,
      embedding: passages.embedding,
    })
    .from(passages)
    .where(
      and(
        inArray(
          passages.textHash,
          needed.map(({ textHash }) => textHash),
        ),
        embeddedBy(passageSetting.model),
      ),
    );
  const vectors = new Map(
    reused.flatMap(({ textHash, embedding }) =>
      embedding ? [[textHash, embedding] as const] : [],
    ),
  );
  const toEmbed = [
    ...new Map(
      needed
        .filter(({ textHash }) => !vectors.has(textHash))
        .map(({ textHash, text }) => [textHash, text]),
    ),
  ];
  if (toEmbed.length > 0) {
    const made = await modelPath().embedPassages(
      toEmbed.map(([, text]) => text),
    );
    toEmbed.forEach(([textHash], index) => {
      vectors.set(textHash, made[index]);
    });
  }
  return vectors;
}

/** A passage whose vector the model made. */
function embeddedBy(model: string) {
  return and(eq(passages.embeddingModel, model), isNotNull(passages.embedding));
}

function keptAs(passage: ListedPassage, file: SourceFile) {
  return {
    reference: passage.reference,
    kind: passage.kind,
    text: passage.text,
    textHash: sha256(passage.text),
    sourceFileId: file.id,
    place: passage.place,
    figures: passage.figures,
    class: passage.class,
    session: passage.session,
    digest: passageDigest(passage, file.digest),
  };
}

/**
 * Reads back everything prepared and compares it with the list, passage by
 * passage, each with its vector.
 */
async function checkInFull(versionId: string, list: PassageList) {
  const held = await passagesHeld(versionId);
  const problems = list.passages.flatMap(
    ({ figures, ...listed }, index): string[] => {
      const expected: Omit<HeldPassage, "kept"> = {
        ...listed,
        figures,
        topic: list.topic,
      };
      const mismatch = `Passage ${index + 1} (${listed.reference}): what was prepared does not match the list.`;
      const prepared = held.find(
        ({ reference }) => reference === listed.reference,
      );
      if (!prepared) return [mismatch];
      const { kept, ...asPrepared } = prepared;
      if (!isDeepStrictEqual(asPrepared, expected)) return [mismatch];
      return kept.embeddingModel === passageSetting.model
        ? []
        : [
            `Passage ${index + 1} (${listed.reference}): it has no vector from ${passageSetting.model}.`,
          ];
    },
  );
  if (held.length !== list.passages.length) {
    problems.push(
      `${held.length} passages were prepared for a list of ${list.passages.length}.`,
    );
  }
  if (problems.length > 0) throw new ImportRefused(problems);
}

/**
 * Publishes the version in one step, so long as it still holds what was
 * checked. From then on it is the Topic's current material.
 */
async function publish(versionId: string, passageCount: number) {
  const published = await database()
    .update(materialVersions)
    .set({ publishedAt: sql`now()` })
    .where(
      and(
        eq(materialVersions.id, versionId),
        isNull(materialVersions.publishedAt),
        sql`(SELECT count(*) FROM ${materialPassages} WHERE ${materialPassages.versionId} = ${versionId}) = ${passageCount}`,
      ),
    )
    .returning({ id: materialVersions.id });
  if (published.length === 0) {
    throw new ImportRefused([
      "The version changed while it was being checked. Start the import again.",
    ]);
  }
}
