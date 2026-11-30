// Lesson attempts read published Plans and their pinned course material from Neon.
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import type { Passage } from "@/course-material/passage";
import { sha256 } from "@/course-material/passage";
import {
  currentMaterial,
  namedPassages,
  referencesIn,
} from "@/course-material/passages";
import { database } from "@/db/database";
import { lessonPlanPublications, lessonPlanVersions } from "@/db/schema";
import { type LessonPlan, readLessonPlan } from "./read-lesson-plan";

/** A published version of a Lesson Plan, and the material it rests on. */
export type PublishedPlan = {
  id: string;
  plan: LessonPlan;
  /** The version of the course material its named passages come from. */
  materialVersionId: string | null;
};

/** The Plan chosen by the latest deployment, even when it restored earlier text. */
export async function latestPublication(topic: string, lesson: number) {
  const [published] = await database()
    .select({
      planVersionId: lessonPlanVersions.id,
      publicationNumber: lessonPlanPublications.number,
    })
    .from(lessonPlanPublications)
    .innerJoin(
      lessonPlanVersions,
      eq(lessonPlanVersions.id, lessonPlanPublications.versionId),
    )
    .where(
      and(
        eq(lessonPlanVersions.topic, topic),
        eq(lessonPlanVersions.lesson, lesson),
      ),
    )
    .orderBy(desc(lessonPlanPublications.number))
    .limit(1);
  if (!published)
    throw new Error(`${topic} has no published Plan for Lesson ${lesson}`);
  return published;
}

/** Every teaching correction since the attempt's publication, in reading order. */
export function correctionsSince(
  topic: string,
  lesson: number,
  publication: number | null,
) {
  return database()
    .select({
      number: lessonPlanPublications.number,
      versionId: lessonPlanVersions.id,
      sentence: sql<string>`${lessonPlanPublications.correction}`,
      markdown: lessonPlanVersions.markdown,
      materialVersionId: lessonPlanVersions.materialVersionId,
    })
    .from(lessonPlanPublications)
    .innerJoin(
      lessonPlanVersions,
      eq(lessonPlanVersions.id, lessonPlanPublications.versionId),
    )
    .where(
      and(
        eq(lessonPlanVersions.topic, topic),
        eq(lessonPlanVersions.lesson, lesson),
        gt(lessonPlanPublications.number, publication ?? 0),
        isNotNull(lessonPlanPublications.correction),
      ),
    )
    .orderBy(asc(lessonPlanPublications.number));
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

/** The old question's picks cannot answer a changed question, even at the same number. */
export function replacedQuestions(
  before: LessonPlan,
  after: LessonPlan,
): number[] {
  return before.testIntuitions
    .filter((old) => {
      const next = after.testIntuitions.find(
        (question) => question.number === old.number,
      );
      return (
        !next ||
        old.question !== next.question ||
        old.afterIdea !== next.afterIdea ||
        old.answers.some((answer, index) => {
          const revised = next.answers[index];
          return (
            answer.letter !== revised.letter ||
            answer.text !== revised.text ||
            answer.right !== revised.right
          );
        })
      );
    })
    .map((question) => question.number);
}

/** A deployment is the only way a new Lesson becomes available. */
export async function lessonsWithPlans(topic: string) {
  const published = await lessonsWithPlansIn([topic]);
  return new Set(published.map(({ lesson }) => lesson));
}

/** Each Lesson of these Topics with a published Plan, as its Topic and number. */
export function lessonsWithPlansIn(topics: readonly string[]) {
  return database()
    .selectDistinct({
      topic: lessonPlanVersions.topic,
      lesson: lessonPlanVersions.lesson,
    })
    .from(lessonPlanPublications)
    .innerJoin(
      lessonPlanVersions,
      eq(lessonPlanVersions.id, lessonPlanPublications.versionId),
    )
    .where(inArray(lessonPlanVersions.topic, [...topics]));
}

export async function latestPlanVersion(topic: string, lesson: number) {
  return (await latestPublication(topic, lesson)).planVersionId;
}

function matchingVersion(topic: string, lesson: number, digest: string) {
  return and(
    eq(lessonPlanVersions.topic, topic),
    eq(lessonPlanVersions.lesson, lesson),
    eq(lessonPlanVersions.digest, digest),
  );
}

/** Check the Plan even when its Topic has yet to receive its first import. */
export async function preparePublication(
  topic: string,
  lesson: number,
  markdown: string,
) {
  const digest = sha256(markdown);
  const [existing] = await database()
    .select({ materialVersionId: lessonPlanVersions.materialVersionId })
    .from(lessonPlanVersions)
    .where(matchingVersion(topic, lesson, digest));
  // Once pinned, a version keeps its original passages, including on a rollback.
  const materialVersionId =
    existing?.materialVersionId ?? (await currentMaterial(topic));
  const references = materialVersionId
    ? await referencesIn(materialVersionId)
    : undefined;
  const plan = readPlan(markdown, references);
  if (plan.lesson !== lesson)
    throw new Error("The filename must name the Topic and Lesson number.");
  return { topic, lesson, digest, markdown, materialVersionId, plan };
}

type Prepared = Awaited<ReturnType<typeof preparePublication>>;

/** Every validated Plan in the deployment appears together, in publication order. */
export async function publishPrepared(prepared: Prepared[]) {
  if (!prepared.length) return;
  const db = database();
  const writes = prepared.flatMap(({ plan, materialVersionId, ...version }) => {
    if (!materialVersionId)
      throw new Error(
        `No course material has been imported for ${version.topic}.`,
      );
    return [
      db
        .insert(lessonPlanVersions)
        .values({ ...version, materialVersionId })
        // Versions kept before course material had a pin may acquire their first one.
        .onConflictDoUpdate({
          target: [
            lessonPlanVersions.topic,
            lessonPlanVersions.lesson,
            lessonPlanVersions.digest,
          ],
          set: { materialVersionId },
          setWhere: isNull(lessonPlanVersions.materialVersionId),
        }),
      db.execute(sql`insert into ${lessonPlanPublications} (version_id, correction)
        select id, ${plan.correction ?? null} from ${lessonPlanVersions}
        where topic = ${version.topic} and lesson = ${version.lesson} and digest = ${version.digest}
          and id is distinct from (
            select p.version_id from ${lessonPlanPublications} p
            join ${lessonPlanVersions} v on v.id = p.version_id
            where v.topic = ${version.topic} and v.lesson = ${version.lesson}
            order by p.number desc limit 1
          )`),
    ];
  });
  await db.batch([
    db.execute(
      sql`select pg_advisory_xact_lock(hashtext('valueit-publish-plans'))`,
    ),
    ...writes,
  ]);
}

/** Publish a single Plan under the same material and version rules as a deployment. */
export async function publishPlan(
  topic: string,
  lesson: number,
  markdown: string,
): Promise<PublishedPlan> {
  const version = await preparePublication(topic, lesson, markdown);
  await publishPrepared([version]);
  const [published] = await database()
    .select({
      id: lessonPlanVersions.id,
      materialVersionId: lessonPlanVersions.materialVersionId,
    })
    .from(lessonPlanVersions)
    .where(matchingVersion(topic, lesson, version.digest));
  return { ...published, plan: version.plan };
}
