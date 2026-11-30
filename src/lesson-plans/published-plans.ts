// Published Lesson Plans. The owner approves a Plan in the repo, and the next
// deployment carries it. Every version a Student has started on is kept in the
// database, so an attempt stays on its version after the repo's Plan changes.
// Each version rests on the course material its Topic had when it was
// published, so its named passages do not change under it.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, desc, eq } from "drizzle-orm";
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
  return (await publishPlan(topic, lesson, markdown)).id;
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

class InvalidPlan extends Error {}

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
  throw new InvalidPlan(
    `The Plan fails the Plan check:\n${problems.join("\n")}`,
  );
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
