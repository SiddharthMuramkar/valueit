// The private list of source files, and their bytes in the private bucket.
// Every file is kept under the SHA-256 of its bytes and checked against it
// before use. Only the owner reaches these, through `src/access/access.ts`.

import { asc, eq } from "drizzle-orm";
import { database } from "@/db/database";
import { sourceFiles } from "@/db/schema";
import { fileStorage } from "./file-storage";
import { sha256 } from "./passage";

export type SourceFile = typeof sourceFiles.$inferSelect;

/** A file that cannot be used: it is missing, or its bytes are not what was accepted. */
export class FileRefused extends Error {}

/**
 * Accepts a file: keeps its bytes under their digest, then records it on the
 * private list. The same bytes again change nothing, whatever their name.
 */
export async function addSourceFile(file: {
  name: string;
  origin: string;
  bytes: Uint8Array<ArrayBuffer>;
}): Promise<SourceFile> {
  const digest = sha256(file.bytes);
  await fileStorage().keep(digest, file.bytes);
  await database()
    .insert(sourceFiles)
    .values({ name: file.name, origin: file.origin, digest, key: digest })
    .onConflictDoNothing();
  const added = await findSourceFile(digest);
  if (!added) throw new Error(`${file.name} could not be added`);
  return added;
}

/** The private list, oldest first. */
export async function sourceFileList(): Promise<SourceFile[]> {
  return database()
    .select()
    .from(sourceFiles)
    .orderBy(asc(sourceFiles.addedAt), asc(sourceFiles.name));
}

/** The file the private list holds under a digest. */
export async function findSourceFile(
  digest: string,
): Promise<SourceFile | undefined> {
  const [found] = await database()
    .select()
    .from(sourceFiles)
    .where(eq(sourceFiles.digest, digest));
  return found;
}

/** A file's bytes, checked against its digest. Bytes that do not match are refused. */
export async function readSourceFile(
  file: SourceFile,
): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = await fileStorage().fetch(file.key);
  if (!bytes) {
    throw new FileRefused(`${file.name} is not in the private bucket`);
  }
  if (sha256(bytes) !== file.digest) {
    throw new FileRefused(
      `The bytes of ${file.name} do not match their digest`,
    );
  }
  return bytes;
}
