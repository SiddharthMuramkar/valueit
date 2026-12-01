// The Course as the site states it. The Topics and their Lesson titles come
// from the one list in src/course/course.ts, which the Lessons read too; this
// module adds what only the public site says about them.

import { type TopicKey, topics } from "@/course/course";
import { status } from "./status";

export type { Topic, TopicKey } from "@/course/course";
export { topics };

/** A Lesson takes about this many minutes, in one sitting. */
export const lessonMinutes = 25;

/**
 * The whole Course. Issue #13 says "about 137 Lessons, near 55 hours for a
 * Student". The sum of the five counts is now 138, two of them provisional:
 * Statistics for Finance came to 19 Lessons, one more than first counted.
 */
export const courseSize = {
  lessonCount: topics.reduce((sum, topic) => sum + topic.lessonCount, 0),
  hours: 55,
} as const;

/** An open Lesson, by its Topic and its number in that Topic. */
export type OpenLesson = { topic: TopicKey; lesson: number };

/**
 * Whether `open` names this Lesson of this Topic. Lesson numbers start at 1
 * in every Topic, so the Topic must match as well as the number.
 */
export function isLessonOpenIn(
  open: readonly OpenLesson[],
  topic: TopicKey,
  lessonNumber: number,
): boolean {
  return open.some(
    (each) => each.topic === topic && each.lesson === lessonNumber,
  );
}

/** Whether an invited Student can take this Lesson of this Topic today. */
export function isLessonOpen(topic: TopicKey, lessonNumber: number): boolean {
  return isLessonOpenIn(status.lessonsOpen, topic, lessonNumber);
}

/** The short marks the Course page puts beside a Topic or a Lesson. */
export const courseMarks = {
  fixed: "Fixed",
  provisional: "Provisional",
  open: "Open",
  notOpenYet: "Not open yet",
} as const;
