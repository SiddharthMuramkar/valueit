// Next year's operating profit for Maya's cart, from Statistics for Finance
// Lesson 18's first Widget: twelve trials, each a possible year with its
// sales growth drawn once, ahead of time, between her best guess less the
// stray and her guess plus the stray. Her base case and trial 1 are marked,
// and a band shows where a trial can land. Shrinking the stray to 0 piles
// every trial onto the base case.
//
// The brief marks the trials' median and shades their 10th to 90th
// percentile; until a finance rule works out a percentile, the sample marks
// trial 1, which the brief's caption names, and shades the reach of the
// draws, from the guess less the stray to the guess plus it. Each draw is
// written as a percent of the stray, which the percentage rule takes: the
// brief's 0.75 is 75.
//
// Its own edge cases are a thirteenth year, one off the pitch with no sales:
// a loss, below zero and below the first bin, so counted in the first bin;
// and a fourteenth, a year dated before today, which presentValue refuses:
// it has no figure, so it is not counted, and the histogram says so.

import type { BlockSample } from "../shared-schema";

const guess = { "@path": "/guess" };
const stray = { "@path": "/stray" };
const call = (rule: string, ...amounts: unknown[]) => ({
  "@call": rule,
  args: { amounts },
});

/** Sales this year less the cost of the coffee sold. */
const grossProfit = call("subtract", 40000, 14000);
/** Gross profit less the pitch rent and permit, marketing and wear. */
const withNoGrowth = call("subtract", 40000, 14000, 8500, 1000, 3000);
/** Next year's operating profit, with sales growing by this much. */
const operatingProfit = (growth: unknown) =>
  call("add", withNoGrowth, call("percentage", grossProfit, growth));

/** Where each trial fell in the stray, from −100 (the guess less all of it) to 100. */
const draws = [
  75, 0, -12.5, 37.5, -12.5, -50, 12.5, -75, 87.5, 25, -62.5, -37.5,
];
const trial = (draw: number) =>
  operatingProfit(call("add", guess, call("percentage", stray, draw)));

export const histogramSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Maya's next year, twelve trials",
      children: ["trials", "guess", "stray"],
    },
    {
      id: "trials",
      component: "Histogram",
      label:
        "Next year's operating profit: twelve trials and a year off the pitch",
      counted: "Years",
      firstBinStart: 12500,
      binWidth: 500,
      bins: 17,
      shownAs: { decimals: 0, percent: false },
      values: [
        ...draws.map(trial),
        call("subtract", 0, 8500, 1000, 3000),
        call("presentValue", operatingProfit(guess), -1, 8),
      ],
      markers: [
        { label: "Base case", amount: operatingProfit(guess) },
        { label: "Trial 1", amount: trial(draws[0]) },
      ],
      spread: {
        label:
          "Where a trial can land, from her guess less the stray to her guess plus the stray",
        low: operatingProfit(call("subtract", guess, stray)),
        high: operatingProfit(call("add", guess, stray)),
      },
    },
    {
      id: "guess",
      component: "AmountSlider",
      label: "Maya's best guess for growth",
      value: guess,
      min: 4,
      max: 20,
      step: 1,
    },
    {
      id: "stray",
      component: "AmountSlider",
      label: "How far growth could stray either way",
      value: stray,
      min: 0,
      max: 8,
      step: 1,
    },
  ],
  startsAt: { guess: 12, stray: 8 },
  words:
    "Each bar counts the years whose operating profit lands in it. [Her base case](amount:Base case) sits near the middle and [trial 1](amount:Trial 1) near the top, and every trial lands [in this band](amount:Where a trial can land, from her guess less the stray to her guess plus the stray), [no lower than this](amount:Where a trial can land, from her guess less the stray to her guess plus the stray, low end) and [no higher than this](amount:Where a trial can land, from her guess less the stray to her guess plus the stray, high end). [Two of the twelve](amount:16,500 to 17,000) land beside the base case, and [the year off the pitch](amount:12,500 to 13,000) is a loss, far below every bin.",
};
