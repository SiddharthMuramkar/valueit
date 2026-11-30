import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { passageSetting } from "../src/ai-services/embedding-settings.ts";
import { madeUpVector } from "../src/ai-services/stand-in-vectors.ts";
import { passageDigest, sha256 } from "../src/course-material/passage.ts";
import type { WrittenPassageList } from "../src/course-material/passage-list.ts";

/**
 * The made-up course material every test copy holds for Accounting 101: one
 * made-up passage under each reference the Lesson Plans name, all taken from
 * `tests/fixtures/lesson-material.txt`, which the test copy's private bucket
 * holds under its digest. Each passage has the vector the scripted stand-in
 * for Voyage gives its text, as the import would make with the stand-in.
 */
const listFile = new URL(
  "./fixtures/course-material/accounting-101.json",
  import.meta.url,
);
const sourceFile = new URL("./fixtures/lesson-material.txt", import.meta.url);

/** The made-up passage list, as written. */
export function madeUpMaterial(): WrittenPassageList {
  return JSON.parse(readFileSync(listFile, "utf8"));
}

/**
 * Puts the made-up material in place as a published version, as an import of
 * the made-up passage list would. Refuses anything but a test copy.
 */
export async function putMadeUpMaterialInPlace(
  databaseUrl: string,
  topic?: string,
) {
  const sql = neon(databaseUrl);
  const [database] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM pg_roles WHERE rolname = 'valueit_ci'
    ) AS is_test_copy
  `;
  if (database?.is_test_copy !== true) {
    throw new Error("Refusing to write made-up material outside a test copy");
  }

  const list = madeUpMaterial();
  if (topic) list.topic = topic;
  const files = [
    { file: sourceFile, name: "lesson-material.txt" },
    { file: listFile, name: "accounting-101.json" },
  ].map(({ file, name }) => {
    const digest = sha256(
      file === listFile && topic ? JSON.stringify(list) : readFileSync(file),
    );
    return { name, origin: `Made up for tests: ${file.pathname}`, digest };
  });
  const [source, listed] = files;
  if (list.passages.some((passage) => passage.source !== source.digest)) {
    throw new Error(
      "The made-up passages must all come from lesson-material.txt",
    );
  }
  const passages = list.passages.map(({ source: _, lessons, ...passage }) => ({
    ...passage,
    figures: passage.figures ?? null,
    textHash: sha256(passage.text),
    digest: passageDigest(passage, source.digest),
    embedding: JSON.stringify(madeUpVector(passage.text, passageSetting)),
    lessons,
  }));

  await sql.transaction([
    sql`
      INSERT INTO source_files (name, origin, digest, key)
      SELECT name, origin, digest, digest
      FROM jsonb_to_recordset(${JSON.stringify(files)}::jsonb)
        AS file (name text, origin text, digest text)
      ON CONFLICT (digest) DO NOTHING
    `,
    sql`
      INSERT INTO material_versions (list_file_id, topic)
      SELECT id, ${list.topic} FROM source_files WHERE digest = ${listed.digest}
      ON CONFLICT (list_file_id) DO NOTHING
    `,
    sql`
      INSERT INTO passages
        (reference, kind, text, text_hash, source_file_id, place, figures,
         class, session, digest, embedding_model, embedding)
      SELECT passage.reference, passage.kind::passage_kind, passage.text,
             passage."textHash", file.id, passage.place,
             NULLIF(passage.figures, 'null'::jsonb),
             passage.class, passage.session, passage.digest,
             ${passageSetting.model}, passage.embedding::vector
      FROM jsonb_to_recordset(${JSON.stringify(passages)}::jsonb)
        AS passage (reference text, kind text, text text, "textHash" text,
                    place jsonb, figures jsonb, class text, session text,
                    digest text, embedding text)
      JOIN source_files AS file ON file.digest = ${source.digest}
      ON CONFLICT (digest) DO UPDATE
        SET embedding_model = excluded.embedding_model,
            embedding = excluded.embedding
        WHERE passages.embedding IS NULL
    `,
    sql`
      INSERT INTO material_passages (version_id, passage_id, lessons)
      SELECT version.id, kept.id,
             ARRAY(SELECT jsonb_array_elements_text(passage.lessons)::integer)
      FROM jsonb_to_recordset(${JSON.stringify(passages)}::jsonb)
        AS passage (digest text, lessons jsonb)
      JOIN passages AS kept ON kept.digest = passage.digest
      JOIN source_files AS list ON list.digest = ${listed.digest}
      JOIN material_versions AS version ON version.list_file_id = list.id
      ON CONFLICT DO NOTHING
    `,
    sql`
      UPDATE material_versions SET published_at = now()
      FROM source_files AS list
      WHERE list.id = material_versions.list_file_id
        AND list.digest = ${listed.digest}
        AND material_versions.published_at IS NULL
    `,
  ]);
}

if (import.meta.main) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  await putMadeUpMaterialInPlace(databaseUrl);
  console.log("The made-up course material is in place.");
}
