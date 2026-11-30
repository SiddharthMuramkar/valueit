import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { type FileStorage, isDigest } from "./file-storage";

/** The folder on this computer that stands in for the private bucket. */
export const standInFolder = path.join(tmpdir(), "valueit-course-material");

/**
 * The stand-in for the private bucket, for local work and the checks: a folder
 * on this computer, holding each file under its digest. Nothing leaves it.
 */
export const fileStorageStandIn: FileStorage = {
  async keep(digest, bytes) {
    await mkdir(standInFolder, { recursive: true });
    await writeFile(where(digest), bytes);
  },

  async fetch(digest) {
    try {
      return new Uint8Array(await readFile(where(digest)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  },
};

function where(digest: string) {
  if (!isDigest(digest)) throw new Error(`"${digest}" is not a file's key`);
  return path.join(standInFolder, digest);
}
