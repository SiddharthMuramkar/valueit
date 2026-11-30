// The published course material, read from Neon. A Lesson Plan's named
// passages are looked up here directly, with no search and no call to Voyage.

import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { database } from "@/db/database";
import {
  materialPassages,
  materialVersions,
  passages,
  sourceFiles,
} from "@/db/schema";
import type { Passage } from "./passage";

/** A passage as a version of the material holds it, with its labels. */
export type HeldPassage = Passage & {
  /** The digest of the file it was taken from. */
  source: string;
  topic: string;
  lessons: number[];
  /**
   * The passage as kept, once, whichever versions hold it, and the model that
   * made its vector.
   */
  kept: { id: string; textHash: string; embeddingModel: string | null };
};

/** What a passage keeps, as the Chatbot is given it, column by column. */
export const passageColumns = {
  reference: passages.reference,
  kind: passages.kind,
  class: passages.class,
  session: passages.session,
  place: passages.place,
  text: passages.text,
  figures: passages.figures,
};

/** A Topic's current material: its latest published version, if it has one. */
export async function currentMaterial(
  topic: string,
): Promise<string | undefined> {
  const [current] = await database()
    .select({ id: materialVersions.id })
    .from(materialVersions)
    .where(
      and(
        eq(materialVersions.topic, topic),
        isNotNull(materialVersions.publishedAt),
      ),
    )
    .orderBy(desc(materialVersions.publishedAt))
    .limit(1);
  return current?.id;
}

/** Every passage a version of the material holds, by reference. */
export async function passagesHeld(versionId: string): Promise<HeldPassage[]> {
  const held = await database()
    .select({
      reference: passages.reference,
      kind: passages.kind,
      class: passages.class,
      session: passages.session,
      source: sourceFiles.digest,
      place: passages.place,
      text: passages.text,
      figures: passages.figures,
      topic: materialVersions.topic,
      lessons: materialPassages.lessons,
      id: passages.id,
      textHash: passages.textHash,
      embeddingModel: passages.embeddingModel,
    })
    .from(materialPassages)
    .innerJoin(passages, eq(passages.id, materialPassages.passageId))
    .innerJoin(sourceFiles, eq(sourceFiles.id, passages.sourceFileId))
    .innerJoin(
      materialVersions,
      eq(materialVersions.id, materialPassages.versionId),
    )
    .where(eq(materialPassages.versionId, versionId))
    .orderBy(asc(passages.reference));
  return held.map(({ topic, id, textHash, embeddingModel, ...passage }) => ({
    ...passage,
    topic: topic ?? "",
    kept: { id, textHash, embeddingModel },
  }));
}

/** The references a version of the material holds. */
export async function referencesIn(versionId: string): Promise<Set<string>> {
  const held = await database()
    .select({ reference: passages.reference })
    .from(materialPassages)
    .innerJoin(passages, eq(passages.id, materialPassages.passageId))
    .where(eq(materialPassages.versionId, versionId));
  return new Set(held.map(({ reference }) => reference));
}

/**
 * The passages a Lesson Plan names, from the version of the material it rests
 * on, in the order the Plan names them.
 */
export async function namedPassages(
  versionId: string,
  references: string[],
): Promise<Passage[]> {
  if (references.length === 0) return [];
  const found = await database()
    .select(passageColumns)
    .from(materialPassages)
    .innerJoin(passages, eq(passages.id, materialPassages.passageId))
    .where(
      and(
        eq(materialPassages.versionId, versionId),
        inArray(passages.reference, references),
      ),
    );
  return references.map((reference) => {
    const passage = found.find((each) => each.reference === reference);
    if (!passage) {
      throw new Error(`The course material holds no passage ${reference}`);
    }
    return passage;
  });
}
