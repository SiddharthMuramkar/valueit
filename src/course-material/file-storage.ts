import { fileStorageStandIn } from "./file-storage-stand-in";
import { neonObjectStorage } from "./neon-object-storage";

/**
 * Where the source files' bytes are kept: the private bucket. Each file sits
 * under the SHA-256 of its bytes, so the key says what the bytes must be.
 * Nothing here checks them. `source-files.ts` does, before any use.
 */
export type FileStorage = {
  /** Keeps bytes under their digest. */
  keep(digest: string, bytes: Uint8Array<ArrayBuffer>): Promise<void>;
  /** The bytes kept under a digest, as they are, or nothing when none are. */
  fetch(digest: string): Promise<Uint8Array<ArrayBuffer> | undefined>;
};

/** The private bucket in Neon's file storage. */
export const bucket = "course-material";

/**
 * Neon's file storage, unless `VALUEIT_FILE_STORAGE=stand-in` asks for a
 * folder on this computer. The stand-in can be chosen only outside Production.
 */
export function fileStorage(): FileStorage {
  const chosen = process.env.VALUEIT_FILE_STORAGE;
  if (!chosen) return neonObjectStorage;
  if (chosen !== "stand-in") {
    throw new Error(
      `VALUEIT_FILE_STORAGE must be "stand-in" or unset, not "${chosen}"`,
    );
  }
  if (process.env.VERCEL_ENV === "production") {
    throw new Error(
      "The stand-in for file storage cannot be chosen on Production",
    );
  }
  return fileStorageStandIn;
}

/** A key the private bucket can hold: a SHA-256, written in hexadecimal. */
export function isDigest(key: string) {
  return /^[0-9a-f]{64}$/.test(key);
}
