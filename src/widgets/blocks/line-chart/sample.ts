// Finding the rate inside a bond's price: what his promise of 30 a year for
// ten years, and 1,000 at the end, is worth at each rate from 0.5% to 4.5%,
// against today's price, with a marker at the rate the Student tries
// (Fundamentals of Finance, Lesson 9). Past 2.5% the gap to the price falls
// below zero. It carries one thing more, of the block's own: a figure with a
// long name whose finance rule refuses its amounts, the last payment dated a
// year before today.

import type { BlockSample } from "../shared-schema";

const rate = { "@path": "/rate" };

/** The promise: 30 at the end of years 1 to 9, and 1,030 in year 10. */
const promise = [...Array.from({ length: 9 }, () => 30), 1030];

const valueAt = (at: unknown) => ({
  "@call": "presentValueOfPayments",
  args: { amounts: [...promise, at] },
});

const priceToday = 1043.76;

/** The rates the line is drawn at, from 0.5% to 4.5%. */
const rates = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5];

export const lineChartSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Finding the rate inside the price",
      children: ["values", "rate"],
    },
    {
      id: "values",
      component: "LineChart",
      title: "What the promise is worth at each rate, in dollars",
      axis: "Rate",
      points: rates,
      percent: true,
      lowest: 850,
      highest: 1250,
      shownAs: { decimals: 2, percent: false },
      lines: [
        {
          label: "Value of the promise",
          tone: "royal",
          amounts: rates.map(valueAt),
        },
        { label: "Price today", tone: "grey", amounts: [priceToday] },
      ],
      marker: { label: "Rate tried", at: rate },
      figures: [
        {
          label: "Value at the rate tried",
          amount: valueAt(rate),
          dot: true,
        },
        {
          label: "Gap to the price",
          amount: {
            "@call": "subtract",
            args: { amounts: [valueAt(rate), priceToday] },
          },
        },
        {
          label: "The last payment, had it been due a year before today",
          amount: {
            "@call": "presentValue",
            args: { amounts: [1030, -1, rate] },
          },
        },
      ],
      stretch: { label: "Rates you can try", between: [1, 4] },
    },
    {
      id: "rate",
      component: "AmountSlider",
      label: "Rate to try",
      value: rate,
      min: 1,
      max: 4,
      step: 0.25,
    },
  ],
  startsAt: { rate: 2 },
  words:
    "At [the rate tried](amount:Rate tried), [the promise is worth](amount:Value at the rate tried) more than [the price today](amount:Price today), and [the gap](amount:Gap to the price) says the rate must be higher. Follow [the line](amount:Value of the promise) down from [its value at 1%](amount:Value of the promise, 1%), across [the rates you can try](amount:Rates you can try).",
};
