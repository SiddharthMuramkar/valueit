// The scripted stand-in's vectors, in place of Voyage's. This file imports
// nothing of the app's, so the script that puts the made-up material in a
// test copy gives each passage the vector the stand-in would.

import { createHash } from "node:crypto";
import type { EmbeddingSetting } from "./embedding-settings";

/**
 * A made-up vector for some text: the same text always gets the same one, and
 * texts that share words lie close together, so a search through the stand-in
 * finds passages that use the words searched for. Each word counts in one
 * dimension picked by its SHA-256; the first dimension keeps a vector from
 * being all zeros.
 */
export function madeUpVector(
  text: string,
  { dimensions }: EmbeddingSetting,
): number[] {
  const vector = new Array<number>(dimensions).fill(0);
  vector[0] = 1;
  for (const word of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
    const picked = createHash("sha256").update(word).digest().readUInt32BE();
    vector[1 + (picked % (dimensions - 1))] += 1;
  }
  const length = Math.hypot(...vector);
  return vector.map((each) => each / length);
}
