// Maya's plan for a station permit, from the Statistics for Finance Lesson on
// decision trees, with the figures of its station permit Widget: apply, and
// open a second cart if the town grants it. The town grants it or refuses it,
// then a good year or a bad one, each end net of the 500 fee, with the plan's
// expected value at the root. It carries what an OutcomeTree must hold up
// with: amounts below zero, long names, a figure at a branch that splits
// again, and chances the Student sets, which can reach 0% and 100%.

import type { BlockSample } from "../shared-schema";

const granted = { "@path": "/granted" };
const goodYear = { "@path": "/goodYear" };
const call = (rule: string, ...amounts: unknown[]) => ({
  "@call": rule,
  args: { amounts },
});
const lessTheFee = (amount: number) => call("subtract", amount, 500);
/** The expected value of two outcomes: the first's chance times it, and the rest. */
const expected = (first: unknown, chance: unknown, second: unknown) =>
  call(
    "add",
    call("percentage", first, chance),
    call("percentage", second, call("subtract", 100, chance)),
  );

/** The year once she opens, worked out at the circle on the right. */
const theYear = expected(lessTheFee(9000), goodYear, lessTheFee(-3000));

export const outcomeTreeSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Maya's station permit",
      children: ["plan", "granted", "goodYear"],
    },
    {
      id: "plan",
      component: "OutcomeTree",
      label: "Apply, and open if the permit comes",
      shownAs: { decimals: 0, percent: false },
      figure: {
        label: "Plan A: open if granted",
        amount: expected(theYear, granted, lessTheFee(0)),
      },
      branches: [
        {
          label: "The town grants the permit",
          chance: granted,
          amount: theYear,
          branches: [
            {
              label: "A good year: commuters flock to the station",
              chance: goodYear,
              amount: lessTheFee(9000),
            },
            {
              label: "A bad year: a rival opens nearby",
              chance: call("subtract", 100, goodYear),
              amount: lessTheFee(-3000),
            },
          ],
        },
        {
          label: "The town refuses the permit",
          chance: call("subtract", 100, granted),
          amount: lessTheFee(0),
        },
      ],
      note: "Each end is net of the 500 fee, paid on applying and kept whatever happens.",
    },
    {
      id: "granted",
      component: "AmountSlider",
      label: "Chance the town grants the permit",
      value: granted,
      min: 0,
      max: 100,
      step: 10,
    },
    {
      id: "goodYear",
      component: "AmountSlider",
      label: "Chance of a good year (Maya's guess)",
      value: goodYear,
      min: 0,
      max: 100,
      step: 5,
    },
  ],
  startsAt: { granted: 60, goodYear: 50 },
  words:
    "If [the town grants the permit](amount:The town grants the permit), the year could bring [8,500](amount:A good year: commuters flock to the station) or [a loss of 3,500](amount:A bad year: a rival opens nearby). With [a 60% chance of the permit](amount:The town grants the permit, chance), the plan is [worth 1,300 today](amount:Plan A: open if granted), though no year pays that.",
};
