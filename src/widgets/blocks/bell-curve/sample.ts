// How far luck alone strays: the share of up days a coin-toss market would
// give, as Statistics for Finance's Lesson 16 draws it, at its 100 days. The
// curve is centred on 50%, as wide as the standard error, with luck's range,
// two standard errors either side, shaded; a marker stands at the share of up
// days seen, and one on each end of luck's range, which the Lesson names.
//
// Lesson 16 works the standard error out from the days, with rules still to
// come, so here the Student sets the standard error itself. Two standard
// errors either side hold the same share of every normal curve, 95.45%, so it
// is written as a fixed figure; the rest is worked out from it. The share
// seen can be pushed past either end of the scale, and the standard error to
// zero, where every day would be the same: what a BellCurve must hold up with.
//
// Beneath it, a second curve holds what a BellCurve shows where a finance
// rule refuses its amounts, as FigureTable's sample does: presentValue
// refuses a figure dated before today. It refuses where the shading starts,
// so the curve stands with none, though the shading is open to the right, and
// it refuses the shading's share and the marker, which are dashes. The second
// curve has no slider, so the Widget keeps to the pane's ten rows.

import type { BlockSample } from "../shared-schema";

const standardError = { "@path": "/standardError" };
const upDays = { "@path": "/upDays" };

/** A figure dated a year before today, which presentValue refuses. */
const beforeToday = (figure: number) => ({
  "@call": "presentValue",
  args: { amounts: [figure, -1, 0] },
});

const lowEnd = {
  "@call": "subtract",
  args: { amounts: [50, standardError, standardError] },
};
const highEnd = {
  "@call": "add",
  args: { amounts: [50, standardError, standardError] },
};

export const bellCurveSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "How far luck alone strays",
      children: ["luck", "standardError", "upDays", "refused"],
    },
    {
      id: "luck",
      component: "BellCurve",
      label: "Share of up days a coin-toss market would give",
      mean: 50,
      spread: standardError,
      lowest: 35,
      highest: 65,
      shownAs: { decimals: 1, percent: true },
      shade: {
        from: lowEnd,
        to: highEnd,
        share: { label: "Luck's range, about 95%", amount: 95.45 },
        rest: {
          label:
            "Beyond luck's range, where a share this far from 50% would be rare from luck alone",
          amount: { "@call": "subtract", args: { amounts: [100, 95.45] } },
        },
        decimals: 2,
      },
      markers: [
        { label: "Up days seen", amount: upDays, tone: "green" },
        { label: "Luck's range, low end", amount: lowEnd },
        { label: "Luck's range, high end", amount: highEnd },
      ],
    },
    {
      id: "standardError",
      component: "AmountSlider",
      label: "Standard error (5 at 100 days)",
      value: standardError,
      min: 0,
      max: 10,
      step: 0.5,
    },
    {
      id: "upDays",
      component: "AmountSlider",
      label: "Up days seen, as a share of days",
      value: upDays,
      min: 25,
      max: 75,
      step: 1,
    },
    {
      id: "refused",
      component: "BellCurve",
      label: "Figures dated before today",
      mean: 50,
      spread: 5,
      lowest: 35,
      highest: 65,
      shownAs: { decimals: 0, percent: true },
      shade: {
        from: beforeToday(45),
        share: { label: "Above a refused end", amount: beforeToday(84.13) },
        decimals: 2,
      },
      markers: [
        { label: "A marker dated before today", amount: beforeToday(55) },
      ],
    },
  ],
  startsAt: { standardError: 5, upDays: 56 },
  words:
    "Luck alone keeps the share of up days inside [luck's range](amount:Luck's range, about 95%) nearly every time: from [40%](amount:Luck's range, low end) to [60%](amount:Luck's range, high end). [The 56% seen](amount:Up days seen) sits well inside it, so it could be luck. Only a share in [the tails](amount:Beyond luck's range, where a share this far from 50% would be rare from luck alone) would be hard to put down to luck.",
};
