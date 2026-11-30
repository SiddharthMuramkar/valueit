// The Course to scale: its five Topics in order, each a stack of its
// Lessons. Names, counts and which counts are provisional come from the
// Course as the site states it (src/site/content/course.ts).

import { topics } from "@/site/content/course";
import type { StacksPicture } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["course-scale"];

export function courseScale(): StacksPicture {
  return {
    kind: "stacks",
    equal: false,
    sum: {
      name: w.course,
      value: rule("add", ...topics.map((topic) => topic.lessonCount)),
    },
    stacks: topics.map((topic, index) => ({
      key: `topic-${index + 1}`,
      name: topic.name,
      total: topic.lessonCount,
      ...(topic.provisional ? { note: words.provisional } : {}),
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
