import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

type Entry = { idx: number; when: number; tag: string };

const { entries } = JSON.parse(
  readFileSync("drizzle/meta/_journal.json", "utf8"),
) as { entries: Entry[] };

test("table changes are numbered in order", () => {
  entries.forEach((entry, position) => {
    expect(entry.idx).toBe(position);
    expect(entry.tag.startsWith(String(position).padStart(4, "0"))).toBe(true);
  });
});

/**
 * Drizzle applies a table change only if it is newer than the newest one a
 * database already has, and skips older ones without a word. Two branches
 * merged by hand can leave a later change dated before an earlier one.
 */
test("each table change is dated after the one before it", () => {
  for (const [earlier, later] of entries.slice(0, -1).map((entry, i) => {
    return [entry, entries[i + 1]] as const;
  })) {
    expect(later.when, `${later.tag} after ${earlier.tag}`).toBeGreaterThan(
      earlier.when,
    );
  }
});
