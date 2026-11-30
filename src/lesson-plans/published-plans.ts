// Published Lesson Plans. The owner approves a Plan in the repo, and the next
// deployment carries it. Every version a Student has started on is kept in the
// database, so an attempt stays on its version after the repo's Plan changes.
// Each version rests on the course material its Topic had when it was
// published, so its named passages do not change under it.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import type { Passage } from "@/course-material/passage";
import { sha256 } from "@/course-material/passage";
import {
  currentMaterial,
  namedPassages,
  referencesIn,
} from "@/course-material/passages";
import { database } from "@/db/database";
import { lessonPlanVersions } from "@/db/schema";
import { type LessonPlan, readLessonPlan } from "./read-lesson-plan";

/** A published version of a Lesson Plan, and the material it rests on. */
export type PublishedPlan = {
  id: string;
  plan: LessonPlan;
  /** The version of the course material its named passages come from. */
  materialVersionId: string | null;
};

/**
 * The latest version of a Lesson's Plan: the one this deployment carries. It
 * is published the first time it is asked for. Returns the version's id.
 */
export async function latestPlanVersion(topic: string, lesson: number) {
  return (await publishPlan(topic, lesson, planInRepo(topic, lesson))).id;
}

/**
 * Publishes a Plan as written, on the Topic's current course material, unless
 * it is published already. A Plan that fails the Plan check, or names a
 * passage the material does not hold, is never published.
 */
export async function publishPlan(
  topic: string,
  lesson: number,
  markdown: string,
): Promise<PublishedPlan> {
  const version = { topic, lesson, digest: sha256(markdown) };
  const published = await findVersion(version);
  if (published) return published;

  const materialVersionId = (await currentMaterial(topic)) ?? null;
  readPlan(
    markdown,
    materialVersionId ? await referencesIn(materialVersionId) : new Set(),
  );
  await database()
    .insert(lessonPlanVersions)
    .values({ ...version, markdown, materialVersionId })
    .onConflictDoNothing();
  const publishedNow = await findVersion(version);
  if (!publishedNow)
    throw new Error(`Lesson ${lesson}'s Plan was not published`);
  return publishedNow;
}

/** Reads a Plan as written. One that fails the Plan check is an error. */
export function readPlan(
  markdown: string,
  heldPassages?: ReadonlySet<string>,
): LessonPlan {
  const reading = readLessonPlan(markdown, heldPassages);
  if (reading.ok) return reading.plan;
  const problems = reading.problems.map(
    ({ line, where, problem }) => `line ${line}, ${where}: ${problem}`,
  );
  throw new Error(`The Plan fails the Plan check:\n${problems.join("\n")}`);
}

/**
 * The passages a published Plan names for one idea, in the Plan's order,
 * looked up in the material the Plan rests on. Nothing is searched.
 */
export async function passagesForIdea(
  { plan, materialVersionId }: Omit<PublishedPlan, "id">,
  idea: number,
): Promise<Passage[]> {
  const references = plan.material.references
    .filter((reference) => reference.idea === idea)
    .flatMap(({ passages }) => passages);
  if (!materialVersionId) return [];
  return namedPassages(materialVersionId, references);
}

async function findVersion(version: {
  topic: string;
  lesson: number;
  digest: string;
}): Promise<PublishedPlan | undefined> {
  const [found] = await database()
    .select({
      id: lessonPlanVersions.id,
      markdown: lessonPlanVersions.markdown,
      materialVersionId: lessonPlanVersions.materialVersionId,
    })
    .from(lessonPlanVersions)
    .where(
      and(
        eq(lessonPlanVersions.topic, version.topic),
        eq(lessonPlanVersions.lesson, version.lesson),
        eq(lessonPlanVersions.digest, version.digest),
      ),
    );
  if (!found) return undefined;
  const { markdown, ...published } = found;
  return { ...published, plan: readPlan(markdown) };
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
