import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * The Lessons of one Topic whose Lesson Plan is written: the numbered files
 * under docs/lesson-plans/<topic>/, read at build time, so the list is never
 * typed by hand and agrees with the count on About.
 */
export function writtenLessons(
  topicKey: string,
  root: string = process.cwd(),
): number[] {
  const folder = join(root, "docs", "lesson-plans", topicKey);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .map((name) => /^(\d+)-.+\.md$/.exec(name))
    .filter((match) => match !== null)
    .map((match) => Number(match[1]))
    .sort((a, b) => a - b);
}
