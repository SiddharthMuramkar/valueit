// A passage of Damodaran's material, as ValueIt keeps it. This file imports
// nothing of the app's, so the script that puts the made-up material in a test
// copy works out each passage's digest exactly as the import does.

import { createHash } from "node:crypto";

/**
 * What a passage keeps, by kind: a video's short passage and its timestamp, a
 * slide's teaching point and page, a chart's or table's labels, units and
 * stated figures, a workbook's figures with their sheet and cells.
 */
export type PassageKind = "video" | "slide" | "chart" | "workbook";

/**
 * Where a passage sits in its source: a video's timestamps, as "1:05" or
 * "1:02:05"; a slide's, chart's or table's page; a workbook's sheet.
 */
export type Place =
  | { from: string; to: string }
  | { page: number }
  | { sheet: string };

/** A figure as stated, with its label and unit, and a workbook's cell. */
export type Figure = {
  label: string;
  value: number;
  unit: string;
  cell?: string;
};

/** A passage: what a Lesson Plan names, and what the Chatbot is given. */
export type Passage = {
  /** The stable reference a Lesson Plan names it by. */
  reference: string;
  kind: PassageKind;
  /** Damodaran's Class and Session it comes from. */
  class: string;
  session: string;
  place: Place;
  /** Its exact text. */
  text: string;
  figures: Figure[] | null;
};

/**
 * How a passage's reference is written: words joined by hyphens, and parts by
 * slashes, such as `accounting/s1/slide-2`.
 */
export const referencePattern =
  /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

/** The SHA-256 of some bytes or text, as 64 hexadecimal digits. */
export function sha256(content: Uint8Array | string) {
  return createHash("sha256").update(content).digest("hex");
}

/**
 * What tells one passage from another: the SHA-256 of everything it keeps,
 * with the digest of the file it was taken from. The same passage imported
 * again is the same passage.
 */
export function passageDigest(
  passage: Omit<Passage, "figures"> & { figures?: Figure[] | null },
  sourceDigest: string,
) {
  const { reference, kind, place, text, figures } = passage;
  const kept = {
    reference,
    kind,
    class: passage.class,
    session: passage.session,
    source: sourceDigest,
    place,
    text,
    figures: figures ?? null,
  };
  return sha256(JSON.stringify(inOneOrder(kept)));
}

/** The same value with every object's keys sorted, so equal values write alike. */
function inOneOrder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(inOneOrder);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, each]) => each !== undefined)
      .sort(([first], [second]) => (first < second ? -1 : 1))
      .map(([key, each]) => [key, inOneOrder(each)]),
  );
}
