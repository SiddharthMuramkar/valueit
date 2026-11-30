// The Course to scale: its five Topics in order, each a stack of its
// Lessons. Accounting 101's twelve are fixed; the other counts are
// provisional (issue #13, "How the Course breaks into Topics and Lessons").

import type { StacksPicture } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["course-scale"];

export const lessonsPerTopic = [12, 18, 16, 49, 42] as const;

export function courseScale(): StacksPicture {
  return {
    kind: "stacks",
    equal: false,
    sum: { name: w.course, value: rule("add", ...lessonsPerTopic) },
    stacks: w.topics.map((topic, index) => ({
      key: `topic-${index + 1}`,
      name: topic,
      total: lessonsPerTopic[index],
      ...(index === 0 ? {} : { note: words.provisional }),
      amounts: [
        {
          key: `topic-${index + 1}.lessons`,
          name: topic,
          value: lessonsPerTopic[index],
          series: "cart",
        },
      ],
    })),
  };
}
