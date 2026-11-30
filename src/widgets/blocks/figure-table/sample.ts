// What each of a run of payments is worth today, at a rate the Student sets.
// It carries what a FigureTable must hold up with: a figure below zero, a
// long name, a row without a tone, and a finance rule that refuses its
// amounts, a payment dated before today.

import type { BlockSample } from "../shared-schema";

const rate = { "@path": "/rate" };
const plus = (...amounts: unknown[]) => ({
  "@call": "add",
  args: { amounts },
});
const presentValue = (payment: number, years: number, at: unknown) => ({
  "@call": "presentValue",
  args: { amounts: [payment, years, at] },
});

export const figureTableSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Each payment, today",
      children: ["payments", "rate"],
    },
    {
      id: "payments",
      component: "FigureTable",
      title: "What each payment is worth today",
      columns: [
        { heading: "Payment", shownAs: { decimals: 0, percent: false } },
        { heading: "Rate", shownAs: { decimals: 1, percent: true } },
        { heading: "Present value", shownAs: { decimals: 2, percent: false } },
      ],
      rows: [
        {
          label: "Year 1",
          amounts: [1000, rate, presentValue(1000, 1, rate)],
          tone: "royal",
        },
        {
          label: "Year 2",
          amounts: [
            1000,
            plus(rate, 0.5),
            presentValue(1000, 2, plus(rate, 0.5)),
          ],
          tone: "royal",
        },
        {
          label: "Year 3, the last payment and the deposit paid back together",
          amounts: [1500, plus(rate, 1), presentValue(1500, 3, plus(rate, 1))],
          tone: "green",
        },
        {
          label: "The fee, paid today",
          amounts: [-250, rate, presentValue(-250, 0, rate)],
          tone: "rust",
        },
        {
          label: "A payment dated before today",
          amounts: [400, rate, presentValue(400, -1, rate)],
        },
      ],
    },
    {
      id: "rate",
      component: "AmountSlider",
      label: "Rate for year 1",
      value: rate,
      min: 0,
      max: 20,
      step: 0.5,
    },
  ],
  startsAt: { rate: 8 },
  words:
    "Money paid later is worth less today: compare [the payment in year 2](amount:Year 2) with [what it is worth now](amount:Year 2, Present value). [The fee](amount:The fee, paid today) is money out, so it stays below zero.",
};
