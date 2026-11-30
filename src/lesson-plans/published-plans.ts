// Published Lesson Plans. The owner approves a Plan in the repo, and the next
// deployment carries it. Every version a Student has started on is kept in the
// database, so an attempt stays on its version after the repo's Plan changes.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { database } from "@/db/database";
import { lessonPlanVersions } from "@/db/schema";
import { type LessonPlan, readLessonPlan } from "./read-lesson-plan";

/**
 * The latest version of a Lesson's Plan: the one this deployment carries. It
 * is published the first time it is asked for. Returns the version's id.
 */
export async function latestPlanVersion(topic: string, lesson: number) {
  const markdown = planInRepo(topic, lesson);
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

/** Reads a Plan as written. One that fails the Plan check is an error. */
export function readPlan(markdown: string): LessonPlan {
  const reading = readLessonPlan(markdown);
  if (reading.ok) return reading.plan;
  const problems = reading.problems.map(
    ({ line, where, problem }) => `line ${line}, ${where}: ${problem}`,
  );
  throw new Error(`The Plan fails the Plan check:\n${problems.join("\n")}`);
}

/** The repo's Plan for a Lesson, as written: `<topic>/<NN>-<slug>.md`. */
function planInRepo(topic: string, lesson: number) {
  const folder = path.join(process.cwd(), "docs/lesson-plans", topic);
  const numbered = `${String(lesson).padStart(2, "0")}-`;
  const file = readdirSync(folder).find(
    (name) => name.startsWith(numbered) && name.endsWith(".md"),
  );
  if (!file) throw new Error(`${topic} has no Plan for Lesson ${lesson}`);
  return readFileSync(path.join(folder, file), "utf8");
}
