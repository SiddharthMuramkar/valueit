import { AwsClient } from "aws4fetch";
import { bucket, type FileStorage, isDigest } from "./file-storage";

/**
 * The real path: the private bucket in Neon's file storage, reached through
 * its S3-style API with a credential issued on this environment's own branch.
 */
export const neonObjectStorage: FileStorage = {
  async keep(digest, bytes) {
    const response = await storage().fetch(objectAddress(digest), {
      method: "PUT",
      body: bytes,
      // The bucket refuses bytes whose SHA-256 is not the key's.
      headers: { "X-Amz-Content-Sha256": digest },
    });
    if (!response.ok) {
      throw new Error(
        `The private bucket refused the file (${response.status})`,
      );
    }
  },

  async fetch(digest) {
    const response = await storage().fetch(objectAddress(digest));
    if (response.status === 404) return undefined;
    if (!response.ok) {
      throw new Error(`The private bucket gave no file (${response.status})`);
    }
    return new Uint8Array(await response.arrayBuffer());
  },
};

function objectAddress(digest: string) {
  if (!isDigest(digest)) throw new Error(`"${digest}" is not a file's key`);
  return `${setting("NEON_STORAGE_ENDPOINT").replace(/\/$/, "")}/${bucket}/${digest}`;
}

function storage() {
  return new AwsClient({
    service: "s3",
    region: setting("NEON_STORAGE_REGION"),
    accessKeyId: setting("NEON_STORAGE_ACCESS_KEY_ID"),
    secretAccessKey: setting("NEON_STORAGE_SECRET_ACCESS_KEY"),
    retries: 2,
  });
}

function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
