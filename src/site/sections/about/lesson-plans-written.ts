import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { topics } from "@/site/content/course";

/**
 * How many Lesson Plans are written: the Plans under docs/lesson-plans/, one
 * folder per Topic. Read at build time, so the figure is never typed twice.
 */
export function lessonPlansWritten(root: string = process.cwd()): number {
  return topics.reduce((sum, topic) => {
    const folder = join(root, "docs", "lesson-plans", topic.key);
    if (!existsSync(folder)) return sum;
    const plans = readdirSync(folder).filter((name) =>
      /^\d+-.+\.md$/.test(name),
    );
    return sum + plans.length;
  }, 0);
}
