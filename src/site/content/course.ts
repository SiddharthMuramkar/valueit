// The Course as the site states it. The Topics and their Lesson titles come
// from the one list in src/course/course.ts, which the Lessons read too; this
// module adds what only the public site says about them.

import { type Topic, topicCalled, topics } from "@/course/course";
import { status } from "./status";

export type { Topic, TopicKey } from "@/course/course";
export { topics };

/** A Lesson takes about this many minutes, in one sitting. */
export const lessonMinutes = 25;

/**
 * The whole Course. Issue #13 says "about 137 Lessons, near 55 hours for a
 * Student"; 137 is the sum of the five counts, four of them provisional.
 */
export const courseSize = {
  lessonCount: topics.reduce((sum, topic) => sum + topic.lessonCount, 0),
  hours: 55,
} as const;

export type LessonTitle = { number: number; title: string };

/** Accounting 101's twelve Lessons, fixed, in order. */
export const accounting101Lessons: readonly LessonTitle[] = (
  topicCalled("accounting-101") as Topic
).lessons.map((title, index) => ({ number: index + 1, title }));

/** Whether an invited Student can take this Accounting 101 Lesson today. */
export function isLessonOpen(lessonNumber: number): boolean {
  return status.lessonsOpen.includes(lessonNumber);
}

/** The short marks the Course page puts beside a Topic or a Lesson. */
export const courseMarks = {
  fixed: "Fixed",
  provisional: "Provisional",
  open: "Open",
  notOpenYet: "Not open yet",
} as const;
