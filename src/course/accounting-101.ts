import { lessonNumber as lessonIn, type Topic, topicCalled } from "./course";

// Accounting 101 as the Course's list holds it. Kept for code written before
// the Lessons knew more than one Topic.
const topic = topicCalled("accounting-101") as Topic;

/** Accounting 101: the Topic, and its 12 Lessons in their fixed order. */
export const accounting101 = {
  /** Its address, and its name in every record and in `docs/lesson-plans`. */
  slug: topic.key,
  name: topic.name,
  lessons: topic.lessons,
} as const;

/** The Lesson a page address names, as "1" to "12" in `/accounting-101/1`. */
export function lessonNumber(inAddress: string): number | undefined {
  return lessonIn(topic, inAddress);
}
