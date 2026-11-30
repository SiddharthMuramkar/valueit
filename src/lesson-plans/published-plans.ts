// Published Lesson Plans. The owner approves a Plan in the repo, and the next
// deployment carries it. Every version a Student has started on is kept in the
// database, so an attempt stays on its version after the repo's Plan changes.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, desc, eq } from "drizzle-orm";
import { database } from "@/db/database";
import { lessonPlanVersions } from "@/db/schema";
import { type LessonPlan, readLessonPlan } from "./read-lesson-plan";

/**
 * The latest version of a Lesson's Plan: the one this deployment carries. It
 * is published the first time it is asked for. Returns the version's id.
 */
export async function latestPlanVersion(topic: string, lesson: number) {
  const markdown = planInRepo(topic, lesson);
  if (markdown === undefined) {
    const [latest] = await database()
      .select({ id: lessonPlanVersions.id })
      .from(lessonPlanVersions)
      .where(
        and(
          eq(lessonPlanVersions.topic, topic),
          eq(lessonPlanVersions.lesson, lesson),
        ),
      )
      .orderBy(desc(lessonPlanVersions.publishedAt))
      .limit(1);
    if (!latest) throw new Error(`${topic} has no Plan for Lesson ${lesson}`);
    return latest.id;
  }
  // A Plan that fails the Plan check is never published.
  readPlan(markdown);
  const version = {
    topic,
    lesson,
    digest: createHash("sha256").update(markdown).digest("hex"),
  };

  const db = database();
  await db
    .insert(lessonPlanVersions)
    .values({ ...version, markdown })
    .onConflictDoNothing();
  const [published] = await db
    .select({ id: lessonPlanVersions.id })
    .from(lessonPlanVersions)
    .where(
      and(
        eq(lessonPlanVersions.topic, version.topic),
        eq(lessonPlanVersions.lesson, version.lesson),
        eq(lessonPlanVersions.digest, version.digest),
      ),
    );
  return published.id;
}

class InvalidPlan extends Error {}

/** Reads a Plan as written. One that fails the Plan check is an error. */
export function readPlan(markdown: string): LessonPlan {
  const reading = readLessonPlan(markdown);
  if (reading.ok) return reading.plan;
  const problems = reading.problems.map(
    ({ line, where, problem }) => `line ${line}, ${where}: ${problem}`,
  );
  throw new InvalidPlan(
    `The Plan fails the Plan check:\n${problems.join("\n")}`,
  );
}

/** The approved Plan files shipped with this deployment, by Lesson number. */
function planFiles(topic: string) {
  const folder = path.join(process.cwd(), "docs/lesson-plans", topic);
  const files = new Map<number, string>();
  for (const file of readdirSync(folder)) {
    const numbered = /^(\d{2})-.+\.md$/.exec(file);
    if (numbered) files.set(Number(numbered[1]), path.join(folder, file));
  }
  return files;
}

/** The repo's Plan for a Lesson, as written: `<topic>/<NN>-<slug>.md`. */
function planInRepo(topic: string, lesson: number) {
  const file = planFiles(topic).get(lesson);
  return file && readFileSync(file, "utf8");
}

/** The Lessons whose Plan has been published. A new file must pass publication
 * before this deployment offers its Lesson for the first time. */
export async function lessonsWithPlans(topic: string) {
  const published = await database()
    .selectDistinct({ lesson: lessonPlanVersions.lesson })
    .from(lessonPlanVersions)
    .where(eq(lessonPlanVersions.topic, topic));
  const ready = new Set(published.map(({ lesson }) => lesson));
  for (const lesson of planFiles(topic).keys()) {
    if (ready.has(lesson)) continue;
    try {
      await latestPlanVersion(topic, lesson);
      ready.add(lesson);
    } catch (error) {
      if (!(error instanceof InvalidPlan)) throw error;
    }
  }
  return ready;
}
