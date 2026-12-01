import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { type TopicKey, topics } from "@/site/content/course";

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

/**
 * Every Topic's written Lessons by its key, for the Course to scale: the page
 * reads them here on the server and hands them to the Widget, which the
 * browser draws without the files.
 */
export function writtenLessonsByTopic(
  root: string = process.cwd(),
): Record<TopicKey, number[]> {
  return Object.fromEntries(
    topics.map((topic) => [topic.key, writtenLessons(topic.key, root)]),
  ) as Record<TopicKey, number[]>;
}
