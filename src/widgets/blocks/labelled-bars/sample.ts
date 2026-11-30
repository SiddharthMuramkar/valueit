// Twelve lottery draws against Maya's weekly sales, from Statistics for
// Finance Lesson 9's outline: each bar the correlation of a draw's last digit
// with her sales over the same ten weeks, made ahead, pure chance. Two lines
// mark the pass mark either side of zero, at the start where a correlation
// from ten weeks passes the 5% test, and the draws the Student has searched
// so far are marked out from the rest. It carries what a LabelledBars must
// hold up with: bars below zero and one at zero, twelve bars, a line worked
// out by a finance rule, a run that moves while it is on screen and, beyond
// the outline, one long name with a second figure that has a long name too,
// and lines the Student can take past the scale's ends, which stretch it.

import type { BlockSample } from "../shared-schema";

/** The correlation of each draw's last digit with Maya's weekly sales. */
const correlations = [
  -0.06, 0.21, 0, -0.15, 0.12, 0.01, -0.39, -0.76, -0.18, 0.55, -0.12, -0.14,
];

/** The one draw past a pass line, under the long name it is reported by. */
export const longName =
  "Draw 8, the one past a line: the draw a searcher would report";

/** The long name of the eighth draw's second figure. */
export const besideName = "Its chance by luck, were it the only draw searched";

const nameOf = (draw: number) => (draw === 8 ? longName : `Draw ${draw}`);

/**
 * The eighth draw's chance of a correlation this far from zero by luck alone,
 * from ten weeks, in points: made ahead, as its Plan would state it.
 */
const byLuck = {
  label: besideName,
  amount: 1.07,
  shownAs: { decimals: 1, percent: true },
};

const passMark = { "@path": "/passMark" };

export const labelledBarsSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Twelve lottery draws against Maya's sales",
      children: ["draws", "searched", "passMark"],
    },
    {
      id: "draws",
      component: "LabelledBars",
      title: "Correlation of each draw's last digit with Maya's weekly sales",
      shownAs: { decimals: 2, percent: false },
      lowest: -0.8,
      highest: 0.8,
      bars: correlations.map((correlation, at) => ({
        label: nameOf(at + 1),
        amount: correlation,
        tone: "royal",
        ...(at + 1 === 8 ? { beside: byLuck } : {}),
      })),
      marked: { label: "Searched", from: 1, to: { "@path": "/searched" } },
      lines: [
        { label: "Pass mark", amount: passMark },
        {
          label: "Pass mark, below zero",
          amount: { "@call": "subtract", args: { amounts: [0, passMark] } },
        },
      ],
    },
    {
      id: "searched",
      component: "AmountSlider",
      label: "Draws searched",
      value: { "@path": "/searched" },
      min: 1,
      max: 12,
      step: 1,
    },
    {
      id: "passMark",
      component: "AmountSlider",
      label: "Pass mark at",
      value: passMark,
      min: 0.3,
      max: 0.95,
      step: 0.01,
    },
  ],
  startsAt: { searched: 1, passMark: 0.63 },
  words:
    "Search one draw and nothing passes: [the first draw](amount:Draw 1) sits near zero, well inside [the pass mark](amount:Pass mark), the 5% test for ten weeks. Search all twelve and [the eighth](amount:" +
    longName +
    ") crosses [the mark below zero](amount:Pass mark, below zero), though [its chance by luck](amount:" +
    `${longName}, ${besideName}` +
    ") was small. [The draws searched](amount:Searched) are the ones a searcher could report.",
};
