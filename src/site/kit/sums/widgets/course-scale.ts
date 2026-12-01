// The Course to scale: its five Topics in order, each a stack of its
// Lessons, one slab a Lesson. Names, counts and which counts are provisional
// come from the Course as the site states it (src/site/content/course.ts).
// A provisional Topic is a dashed plan; a Topic with its Lesson titles set has
// real slabs, and the ones whose Lesson Plan is written carry an ink top.

import { topics } from "@/site/content/course";
import type { Given, StacksPicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["course-scale"];

/**
 * `written` names, by Topic key, the Lessons whose Lesson Plan is written.
 * The page reads them from docs/lesson-plans/ on the server and hands them
 * in; with none given, no slab is marked and the words name none.
 */
export function courseScale(
  _values: Values = {},
  written: Given = {},
): StacksPicture {
  const count = (name: string, n: number, about: boolean) =>
    (about ? w.aboutCount : w.count)
      .replace("{name}", name)
      .replace("{n}", String(n));
  const counts = topics.map((topic) =>
    count(topic.name, topic.lessonCount, topic.provisional),
  );
  const plans = topics
    .filter((topic) => !topic.provisional)
    .map((topic) => ({ topic, n: written[topic.key]?.length ?? 0 }))
    .filter(({ n }) => n > 0)
    .map(({ topic, n }) =>
      w.writtenCount
        .replace("{name}", topic.name)
        .replace("{n}", String(n))
        .replace("{total}", String(topic.lessonCount)),
    );
  return {
    kind: "stacks",
    equal: false,
    date: w.unit,
    said: [
      w.said,
      ...counts,
      ...(plans.length ? [w.written, ...plans] : []),
      w.noneOpen,
    ].join(" "),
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
        : { slabs: { marked: written[topic.key] ?? [] } }),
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
