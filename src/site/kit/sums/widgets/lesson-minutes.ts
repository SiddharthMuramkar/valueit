// A Lesson fits one sitting of about 25 minutes. The only split the repo
// states is Lesson 1's: its five ideas take about 5, 6, 6, 6 and 2 minutes
// (the Lesson 1 Plan, "Ideas, in order").

import type { StacksPicture } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["lesson-minutes"];

export const minutesPerIdea = [5, 6, 6, 6, 2] as const;

export function lessonMinutes(): StacksPicture {
  const ideas = w.ideas.map((name, index) => ({
    key: `idea-${index + 1}`,
    name,
    value: minutesPerIdea[index],
    series: "cart" as const,
  }));
  return {
    kind: "stacks",
    equal: false,
    flat: true,
    said: w.said,
    stacks: [
      {
        key: "lesson",
        name: w.lesson,
        total: rule("add", ...minutesPerIdea),
        // The first idea stands on the floor; lying down, it comes first.
        amounts: ideas,
      },
    ],
  };
}
