// A Student's Lesson is always read from its published Plan in Neon.
import { and, asc, desc, eq, gt, isNotNull, sql } from "drizzle-orm";
import { database } from "@/db/database";
import { lessonPlanPublications, lessonPlanVersions } from "@/db/schema";
import { type LessonPlan, readLessonPlan } from "./read-lesson-plan";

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
export function readPlan(markdown: string): LessonPlan {
  const reading = readLessonPlan(markdown);
  if (reading.ok) return reading.plan;
  const problems = reading.problems.map(
    ({ line, where, problem }) => `line ${line}, ${where}: ${problem}`,
  );
  throw new Error(`The Plan fails the Plan check:\n${problems.join("\n")}`);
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
