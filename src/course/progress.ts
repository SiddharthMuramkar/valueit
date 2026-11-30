// Which Lessons a person may open, across the whole Course. One pure rule
// decides it from the Topic list, the Lessons with a published Plan and the
// Lessons the Student has finished. The Topic page and every Lesson route ask
// it the same question, so they cannot disagree.

import { and, eq, inArray, isNotNull } from "drizzle-orm";
import type { Person } from "@/access/access";
import { database } from "@/db/database";
import { lessonAttempts } from "@/db/schema";
import { lessonsWithPlansIn } from "@/lesson-plans/published-plans";
import { type Topic, topics } from "./course";

/** A Topic as the order reads it: its key, and its Lesson titles in order. */
export type TopicInOrder = Pick<Topic, "lessons"> & { key: string };

/** One Lesson of one Topic. */
export type LessonAt = { topic: string; lesson: number };

/** What the Course's order makes of one Lesson for one person. */
export type LessonProgress = {
  /** What a Student sees: Closed, Next to take, or Finished. */
  state: "Closed" | "Next" | "Finished";
  /** Whether its Plan is published. */
  ready: boolean;
  /** Whether this person may open it. */
  open: boolean;
};

/**
 * Each Lesson's state, Topic by Topic, in the Course's order. A Lesson with
 * no published Plan is Closed, and a finished one Finished. Otherwise a Lesson
 * opens once the one before it in the Course is finished: Lesson n − 1 of its
 * Topic, or for Lesson 1 the last Lesson of the Topic before. The Course's
 * first Lesson has nothing before it. A Topic with no Lessons yet has no last
 * Lesson, so nothing after it opens in order.
 *
 * The owner may open any Lesson whose Plan is published, whatever the order,
 * so a later Topic can be taken before the one before it is written.
 */
export function lessonStates({
  topics,
  published,
  finished,
  owner = false,
}: {
  topics: readonly TopicInOrder[];
  published: Iterable<LessonAt>;
  finished: Iterable<LessonAt>;
  owner?: boolean;
}): Map<string, LessonProgress[]> {
  const ready = lessonSet(published);
  const done = lessonSet(finished);
  const states = new Map<string, LessonProgress[]>();
  let beforeIsFinished = true;
  for (const topic of topics) {
    const lessons: LessonProgress[] = [];
    for (let lesson = 1; lesson <= topic.lessons.length; lesson++) {
      const at = `${topic.key}/${lesson}`;
      const state = stateOf(ready.has(at), done.has(at), beforeIsFinished);
      lessons.push({
        state,
        ready: ready.has(at),
        open: state !== "Closed" || (owner && ready.has(at)),
      });
      beforeIsFinished = state === "Finished";
    }
    if (!topic.lessons.length) beforeIsFinished = false;
    states.set(topic.key, lessons);
  }
  return states;
}

function stateOf(
  ready: boolean,
  finished: boolean,
  beforeIsFinished: boolean,
): LessonProgress["state"] {
  if (!ready) return "Closed";
  if (finished) return "Finished";
  return beforeIsFinished ? "Next" : "Closed";
}

function lessonSet(lessons: Iterable<LessonAt>) {
  return new Set(
    Array.from(lessons, ({ topic, lesson }) => `${topic}/${lesson}`),
  );
}

/** Every Lesson's state for this Student, Topic by Topic. */
export async function courseProgress(
  student: Person,
  course: readonly TopicInOrder[] = topics,
) {
  const keys = course.map(({ key }) => key);
  const [published, finished] = await Promise.all([
    lessonsWithPlansIn(keys),
    database()
      .selectDistinct({
        topic: lessonAttempts.topic,
        lesson: lessonAttempts.lesson,
      })
      .from(lessonAttempts)
      .where(
        and(
          eq(lessonAttempts.studentId, student.id),
          inArray(lessonAttempts.topic, keys),
          isNotNull(lessonAttempts.finishedAt),
        ),
      ),
  ]);
  return lessonStates({
    topics: course,
    published,
    finished,
    owner: student.isOwner,
  });
}

/** The Topic page and each Lesson route make the same decision for this Student. */
export async function lessonProgress(
  student: Person,
  topic: string,
  course: readonly TopicInOrder[] = topics,
) {
  return (await courseProgress(student, course)).get(topic) ?? [];
}

export async function isOpen(
  student: Person,
  topic: string,
  lesson: number,
  course: readonly TopicInOrder[] = topics,
) {
  const progress = (await lessonProgress(student, topic, course))[lesson - 1];
  return !!progress?.open;
}
