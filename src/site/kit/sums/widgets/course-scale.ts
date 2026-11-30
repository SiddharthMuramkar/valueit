// The Course to scale: its five Topics in order, each a stack of its
// Lessons, one slab a Lesson. Names, counts and which counts are provisional
// come from the Course as the site states it (src/site/content/course.ts).
// A provisional Topic is a dashed plan; Accounting 101's slabs are real, and
// the ones with a written Lesson Plan carry an ink top.

import { topics } from "@/site/content/course";
import type { StacksPicture } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["course-scale"];

/** Lessons whose Lesson Plan is written: Lesson 1 only. */
const plansWritten = 1;

export function courseScale(): StacksPicture {
  return {
    kind: "stacks",
    equal: false,
    date: w.unit,
    said: w.said,
    sum: {
      name: w.course,
      value: rule("add", ...topics.map((topic) => topic.lessonCount)),
    },
    stacks: topics.map((topic, index) => ({
      key: `topic-${index + 1}`,
      name: topic.name,
      total: topic.lessonCount,
      ...(topic.provisional
        ? { note: words.provisional, plan: true, totalNote: w.about }
        : { slabs: { marked: index === 0 ? plansWritten : 0 } }),
      amounts: [
        {
          key: `topic-${index + 1}.lessons`,
          name: topic.name,
          value: topic.lessonCount,
          series: "cart",
        },
      ],
    })),
  };
}
