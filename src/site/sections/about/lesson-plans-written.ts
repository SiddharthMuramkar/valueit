import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { topics } from "@/site/content/course";

/**
 * How many Lesson Plans are written: the Plans under docs/lesson-plans/, one
 * folder per Topic. Read once at build (the About page is static), so the
 * figure is never typed twice; a missing docs folder fails the build.
 */
export function lessonPlansWritten(root: string = process.cwd()): number {
  const plansRoot = join(root, "docs", "lesson-plans");
  if (!existsSync(plansRoot)) {
    // A missing folder would print "0 written" as if it were true.
    throw new Error(`no Lesson Plans folder at ${plansRoot}`);
  }
  return topics.reduce((sum, topic) => {
    const folder = join(root, "docs", "lesson-plans", topic.key);
    if (!existsSync(folder)) return sum;
    const plans = readdirSync(folder).filter((name) =>
      /^\d+-.+\.md$/.test(name),
    );
    return sum + plans.length;
  }, 0);
}
