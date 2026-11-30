// Draw your own line: Maya's ten winter mornings at the cart, his pairs of
// morning temperature and hot chocolates sold, and a straight line the
// Student steers by its slope and its height at 0 degrees. A thin stick joins
// every morning to the line, and the Student marks one day to see its miss.
//
// It carries what a ScatterPlot must hold up with: a long label beside a point
// at the right-hand edge; a guide at a temperature below zero, beyond the
// mornings, where the line is only guessing; and, the edge case of its own, a
// morning whose count a finance rule refuses. The statistics rules still to
// come refuse what they cannot work out; until they come, presentValue
// refusing a payment dated before today stands in.

import type { BlockSample } from "../shared-schema";

const mornings = [
  [1, 14],
  [2, 10],
  [4, 12],
  [5, 8],
  [6, 9],
  [6, 6],
  [8, 3],
  [9, 4],
  [11, 3],
];

const refused = {
  "@call": "presentValue",
  args: { amounts: [5, -1, 8] },
};

export const scatterPlotSample: BlockSample = {
  components: [
    {
      id: "root",
      component: "Widget",
      title: "Draw your own line",
      children: ["mornings", "slope", "height", "day"],
    },
    {
      id: "mornings",
      component: "ScatterPlot",
      title: "Ten winter mornings at the cart",
      x: {
        label: "Morning temperature, °C",
        lowest: -2,
        highest: 14,
        decimals: 1,
      },
      y: { label: "Hot chocolates sold", lowest: -2, highest: 16, decimals: 0 },
      points: [
        ...mornings.map(([x, y]) => ({ x, y })),
        { x: 12, y: 1, label: "Day 10, the warmest of the ten mornings" },
        { x: 3, y: refused, label: "Day 11, uncounted" },
      ],
      line: {
        label: "Your line",
        intercept: { "@path": "/height" },
        slope: { "@path": "/slope" },
        everyMiss: true,
      },
      marked: { label: "Day marked", point: { "@path": "/day" } },
      guides: [
        { label: "Average temperature", axis: "x", at: 6.4 },
        { label: "A frosty morning", axis: "x", at: -1 },
      ],
    },
    {
      id: "slope",
      component: "AmountSlider",
      label: "Slope: hot chocolates per degree",
      value: { "@path": "/slope" },
      min: -2,
      max: 0,
      step: 0.1,
    },
    {
      id: "height",
      component: "AmountSlider",
      label: "Height at 0 degrees",
      value: { "@path": "/height" },
      min: 6,
      max: 18,
      step: 0.5,
    },
    {
      id: "day",
      component: "AmountSlider",
      label: "Day to mark",
      value: { "@path": "/day" },
      min: 1,
      max: 10,
      step: 1,
    },
  ],
  startsAt: { slope: -0.5, height: 10, day: 3 },
  words:
    "Steer [your line](amount:Your line) until the sticks are short. [The day you marked](amount:Day marked) misses it by the length of its stick. Look at [the warmest morning](amount:Day 10, the warmest of the ten mornings), then at [all ten](amount:Ten winter mornings at the cart) around [their average temperature](amount:Average temperature). On [a frosty morning](amount:A frosty morning) the line is guessing beyond the days it has seen.",
};
