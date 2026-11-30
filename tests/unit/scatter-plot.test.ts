import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ScatterPlotApi } from "@/widgets/blocks/scatter-plot/api";
import { scatterPlotSample } from "@/widgets/blocks/scatter-plot/sample";
import {
  crowdedOut,
  type DrawnPlot,
  ScatterPlotDrawing,
  ticksAcross,
} from "@/widgets/blocks/scatter-plot/view";
import { sampleWidget } from "@/widgets/building-blocks";
import { LinkedHighlighting } from "@/widgets/linked-highlighting";
import { checkReply } from "@/widgets/widget-reply";

// ScatterPlot's schema, check, rows and drawing, with Maya's ten winter
// mornings from Statistics for Finance Lessons 9 and 10: his ten pairs of
// morning temperature and hot chocolates sold.

const temperatures = [1, 2, 4, 5, 6, 6, 8, 9, 11, 12];
const hotChocolates = [14, 10, 12, 8, 9, 6, 3, 4, 3, 1];
const tenMornings = temperatures.map((x, at) => ({ x, y: hotChocolates[at] }));

/** The sample's plot, as its properties: what the schema reads. */
function samplePlot() {
  const piece = scatterPlotSample.components.find(
    ({ component }) => component === "ScatterPlot",
  );
  const {
    id: _id,
    component: _component,
    ...plot
  } = structuredClone(piece ?? {});
  return plot as Record<string, unknown> & {
    x: Record<string, unknown>;
    points: Record<string, unknown>[];
    line: Record<string, unknown>;
    marked: Record<string, unknown>;
    guides: Record<string, unknown>[];
  };
}

const reads = (plot: unknown) => ScatterPlotApi.schema.safeParse(plot);

/**
 * Ten winter mornings at the cart, as Lesson 9 opens it: both scales from −2
 * to 14 as on his slide, one day marked by the Student's slider, and thin
 * guides at the average temperature and the average number of hot
 * chocolates, which split the plot into four boxes.
 */
const winterMornings = (change: Record<string, unknown> = {}) =>
  ScatterPlotApi.schema.parse({
    title: "Ten winter mornings at the cart",
    x: {
      label: "Morning temperature, °C",
      lowest: -2,
      highest: 14,
      decimals: 1,
    },
    y: { label: "Hot chocolates sold", lowest: -2, highest: 14, decimals: 0 },
    points: tenMornings,
    marked: { label: "Day shown", point: { "@path": "/day" } },
    guides: [
      { label: "Average temperature", axis: "x", at: 6.4 },
      { label: "Average hot chocolates", axis: "y", at: 7 },
    ],
    ...change,
  });

const checked = (change: Record<string, unknown> = {}) =>
  ScatterPlotApi.check("mornings", winterMornings(change));

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its plot changed. */
function sampleWith(change: (plot: ReturnType<typeof samplePlot>) => void) {
  const components = structuredClone(scatterPlotSample.components);
  const plot = components.find(({ id }) => id === "mornings");
  if (plot) change(plot as ReturnType<typeof samplePlot>);
  return sampleWidget({ ...scatterPlotSample, components });
}

describe("the schema", () => {
  test("takes the sample's plot: a long label, a guide below zero, a refused figure, a line the Student steers and a day marked by a slider", () => {
    expect(reads(samplePlot()).success).toBe(true);
  });

  test.each<[string, unknown[]]>([
    ["no points at all", []],
    ["one point", [{ x: 5, y: 8 }]],
    [
      "every point the same",
      Array.from({ length: 10 }, () => ({ x: 6, y: 7 })),
    ],
    [
      "points below zero",
      [
        { x: -1.66, y: -0.32 },
        { x: -2, y: 3 },
      ],
    ],
    ["sixty points", Array.from({ length: 60 }, (_, at) => ({ x: at, y: at }))],
  ])("takes %s", (_, points) => {
    expect(reads({ ...samplePlot(), points }).success).toBe(true);
  });

  const { title: _title, ...untitled } = samplePlot();
  const {
    line: _line,
    marked: _marked,
    guides: _guides,
    ...bare
  } = samplePlot();

  test("takes a plot of points alone, with no line, mark or guide", () => {
    expect(reads(bare).success).toBe(true);
  });

  test.each<[string, unknown]>([
    [
      "a sixty-first point",
      {
        ...samplePlot(),
        points: Array.from({ length: 61 }, (_, at) => ({ x: at, y: at })),
      },
    ],
    ["a point with no y", { ...samplePlot(), points: [{ x: 1 }] }],
    [
      "a point with a word for its x",
      { ...samplePlot(), points: [{ x: "one", y: 2 }] },
    ],
    [
      "a point with an empty label",
      { ...samplePlot(), points: [{ x: 1, y: 2, label: " " }] },
    ],
    ["a plot with no title", untitled],
    ["a title of spaces alone", { ...samplePlot(), title: "   " }],
    [
      "a scale written with five places",
      { ...samplePlot(), x: { ...samplePlot().x, decimals: 5 } },
    ],
    [
      "a scale written with half a place",
      { ...samplePlot(), x: { ...samplePlot().x, decimals: 0.5 } },
    ],
    [
      "a scale with no label",
      { ...samplePlot(), x: { ...samplePlot().x, label: "" } },
    ],
    [
      "a scale with no highest",
      { ...samplePlot(), x: { ...samplePlot().x, highest: undefined } },
    ],
    [
      "a line with no slope",
      { ...samplePlot(), line: { ...samplePlot().line, slope: undefined } },
    ],
    [
      "a line that fits itself",
      { ...samplePlot(), line: { ...samplePlot().line, fitted: true } },
    ],
    [
      "a marked point that does not say which",
      { ...samplePlot(), marked: { label: "Day marked" } },
    ],
    [
      "a marked point given by its x and y",
      { ...samplePlot(), marked: { label: "Day marked", x: 4, y: 12 } },
    ],
    [
      "a guide on neither scale",
      { ...samplePlot(), guides: [{ label: "Average", axis: "z", at: 6 }] },
    ],
    [
      "three guides",
      {
        ...samplePlot(),
        guides: ["One", "Two", "Three"].map((label) => ({
          label,
          axis: "x",
          at: 1,
        })),
      },
    ],
    ["an empty list of guides", { ...samplePlot(), guides: [] }],
    [
      "a correlation written on the plot",
      { ...samplePlot(), correlation: -0.93 },
    ],
  ])("refuses %s", (_, plot) => {
    expect(reads(plot).success).toBe(false);
  });
});

test.each([0, 1, 10, 60])(
  "a ScatterPlot of %i points takes five rows of the Widget pane",
  (count) => {
    const plot = winterMornings({
      points: Array.from({ length: count }, (_, at) => ({ x: at / 6, y: 1 })),
      marked: undefined,
    });
    expect(ScatterPlotApi.rows(plot)).toBe(5);
  },
);

describe("the check", () => {
  test("passes Lesson 9's ten winter mornings, with a day marked by a slider and the guides at the averages", () => {
    expect(checked()).toEqual([]);
  });

  test("passes the cases the view leaves its line out of: one point, no points, every point the same, and a refused figure", () => {
    const line = { label: "Best fit", intercept: 14.08, slope: -1.11 };
    expect(
      checked({ points: [{ x: 5, y: 8 }], marked: undefined, line }),
    ).toEqual([]);
    expect(checked({ points: [], marked: undefined, line })).toEqual([]);
    expect(
      checked({
        points: Array.from({ length: 10 }, () => ({ x: 6.4, y: 7 })),
        line,
      }),
    ).toEqual([]);
    expect(
      checked({
        points: [
          ...tenMornings,
          {
            x: 3,
            y: { "@call": "presentValue", args: { amounts: [5, -1, 8] } },
          },
        ],
        line,
      }),
    ).toEqual([]);
  });

  test("refuses a scale that does not run upwards, naming the scale, its ends and the change", () => {
    expect(
      checked({
        x: {
          label: "Morning temperature, °C",
          lowest: 14,
          highest: -2,
          decimals: 0,
        },
        y: { label: "Hot chocolates sold", lowest: 7, highest: 7, decimals: 0 },
      }),
    ).toEqual([
      'The ScatterPlot "mornings" has its x scale from 14 to -2: give it a lowest below its highest.',
      'The ScatterPlot "mornings" has its y scale from 7 to 7: give it a lowest below its highest.',
    ]);
  });

  test("refuses a point or a guide fixed outside its scale, naming it, its figure and the scale", () => {
    expect(
      checked({
        points: [
          ...tenMornings.slice(0, 9),
          { x: 12, y: 15, label: "Day 10" },
          { x: -3, y: 16 },
        ],
        guides: [{ label: "Average temperature", axis: "x", at: 20 }],
      }),
    ).toEqual([
      'The ScatterPlot "mornings" has its point 11 at x -3, outside its x scale of -2 to 14: widen the scale to hold it.',
      'The ScatterPlot "mornings" has its guide "Average temperature" at x 20, outside its x scale of -2 to 14: widen the scale to hold it.',
      'The ScatterPlot "mornings" has its point "Day 10" at y 15, outside its y scale of -2 to 14: widen the scale to hold it.',
      'The ScatterPlot "mornings" has its point 11 at y 16, outside its y scale of -2 to 14: widen the scale to hold it.',
    ]);
  });

  test("leaves a point the Student moves to the view, which stretches its scale to hold it", () => {
    expect(
      checked({
        points: [
          ...tenMornings.slice(0, 9),
          { x: 12, y: { "@path": "/day10" } },
        ],
      }),
    ).toEqual([]);
  });

  test("refuses two things of one name, however capitalised or spaced, once each as first written, since words could not point at one of them", () => {
    // The marked point is named "Day shown" too, a third time.
    expect(
      checked({
        points: [
          ...tenMornings.slice(0, 8),
          { x: 11, y: 3, label: "Day shown" },
          { x: 12, y: 1, label: " day  shown " },
        ],
        line: {
          label: "Ten winter mornings at the cart",
          intercept: 14.08,
          slope: -1.11,
        },
      }),
    ).toEqual([
      'The ScatterPlot "mornings" gives more than one thing the name "Day shown": give each its own, so words point at one.',
      'The ScatterPlot "mornings" gives more than one thing the name "Ten winter mornings at the cart": give each its own, so words point at one.',
    ]);
  });

  test("refuses words beside more than twelve points, a label or a figure, since each is written beside its point", () => {
    const labelled = (count: number) =>
      Array.from({ length: count }, (_, at) =>
        at % 2
          ? { x: at, y: 1, label: `Day ${at + 1}` }
          : { x: at, y: 1, figure: 20 + at },
      );
    const figures = "Temperature, °C";

    expect(checked({ points: labelled(12), figures })).toEqual([]);
    expect(checked({ points: labelled(13), figures })).toEqual([
      'The ScatterPlot "mornings" writes a label or a figure beside 13 points: write beside at most 12, and let words light the rest together by its title.',
    ]);
  });

  test("refuses a label too long to read beside its point, naming it and its length", () => {
    const long = "Bayerische Hypo-und Vereinsbank, the bank marked first";
    const points = [
      ...tenMornings.slice(0, 9),
      { x: 12, y: 1, label: "Day 10, the warmest of the ten mornings" },
    ];

    expect(checked({ points })).toEqual([]);
    expect(
      checked({
        points: [...points.slice(0, 9), { x: 12, y: 1, label: long }],
      }),
    ).toEqual([
      `The ScatterPlot "mornings" labels point 10 "${long}", 54 characters written beside its point: keep a point's label to 40, and say more in your words.`,
    ]);
  });

  test("refuses a figure beside a point with nothing to say what the figures are", () => {
    const points = tenMornings.map((point, at) => ({
      ...point,
      figure: at + 17,
    }));

    expect(checked({ points, figures: "Temperature, °C" })).toEqual([]);
    expect(checked({ points })).toEqual([
      'The ScatterPlot "mornings" writes a figure beside a point, but has no figures to say what they are: add figures, naming them with their unit.',
    ]);
  });

  test("refuses figures named as something else is, since words point at them by that name", () => {
    expect(
      checked({
        points: [{ x: 1, y: 14, figure: 17 }],
        marked: undefined,
        figures: "Average temperature",
      }),
    ).toEqual([
      'The ScatterPlot "mornings" gives more than one thing the name "Average temperature": give each its own, so words point at one.',
    ]);
  });

  describe("a line fixed at its figures", () => {
    const bestFit = (intercept: number, slope: number) => ({
      label: "Best fit",
      intercept,
      slope,
      everyMiss: true,
    });

    test("passes his best-fit line, which runs inside the scale over the mornings", () => {
      expect(checked({ line: bestFit(14.08, -1.11) })).toEqual([]);
    });

    test.each<[string, number, number, string]>([
      [
        "a line that never enters the plot",
        100,
        0,
        'The ScatterPlot "mornings" has its line "Best fit" from y 100 to y 100 between x 1 and x 12, beyond its y scale of -2 to 14: widen the y scale to hold it, or check its intercept is its height where x is 0.',
      ],
      [
        "a line that runs above the plot over every morning",
        50,
        -0.1,
        'The ScatterPlot "mornings" has its line "Best fit" from y 49.9 to y 48.8 between x 1 and x 12, beyond its y scale of -2 to 14: widen the y scale to hold it, or check its intercept is its height where x is 0.',
      ],
      [
        "a line that leaves the plot over some of the mornings",
        18,
        -1.11,
        'The ScatterPlot "mornings" has its line "Best fit" from y 16.89 to y 4.68 between x 1 and x 12, beyond its y scale of -2 to 14: widen the y scale to hold it, or check its intercept is its height where x is 0.',
      ],
    ])(
      "refuses %s, naming where it runs and the scale",
      (_, intercept, slope, problem) => {
        expect(checked({ line: bestFit(intercept, slope) })).toEqual([problem]);
      },
    );

    test("refuses a line given by its height at the left edge of the scale in place of its intercept", () => {
      // Price to book against the spread of six banks' returns: the line's
      // height at 0 is 3.6, but at the scale's left edge, 15, it is 2.5.
      const plot = winterMornings({
        x: {
          label: "Standard deviation of returns, %",
          lowest: 15,
          highest: 45,
          decimals: 0,
        },
        y: { label: "Price to book", lowest: 0, highest: 3, decimals: 2 },
        points: [
          [22, 1.9],
          [28, 1.1],
          [19, 2.6],
          [35, 0.7],
          [25, 1.4],
          [41, 0.6],
        ].map(([x, y]) => ({ x, y })),
        marked: undefined,
        guides: undefined,
        line: { label: "Best fit", intercept: 2.5, slope: -0.075 },
      });

      expect(ScatterPlotApi.check("risk", plot)).toEqual([
        'The ScatterPlot "risk" has its line "Best fit" from y 1.075 to y -0.575 between x 19 and x 41, beyond its y scale of 0 to 3: widen the y scale to hold it, or check its intercept is its height where x is 0.',
      ]);
      expect(
        ScatterPlotApi.check("risk", {
          ...plot,
          line: { label: "Best fit", intercept: 3.6, slope: -0.075 },
        }),
      ).toEqual([]);
    });

    test("holds the line inside the scale where a fixed x guide crosses it too", () => {
      // Over the mornings alone it runs from 12.78 down to −1.52, inside.
      expect(checked({ line: bestFit(14.08, -1.3) })).toEqual([]);
      expect(
        checked({
          line: bestFit(14.08, -1.3),
          guides: [{ label: "Temperature asked about", axis: "x", at: 14 }],
        }),
      ).toEqual([
        'The ScatterPlot "mornings" has its line "Best fit" from y 12.78 to y -4.12 between x 1 and x 14, beyond its y scale of -2 to 14: widen the y scale to hold it, or check its intercept is its height where x is 0.',
      ]);
    });

    test("leaves a line that moves, or one over fewer than two x's, to the view", () => {
      expect(
        checked({
          line: {
            label: "Your line",
            intercept: { "@path": "/height" },
            slope: 0,
          },
        }),
      ).toEqual([]);
      expect(
        checked({
          points: [{ x: 5, y: 8 }],
          marked: undefined,
          line: bestFit(100, 0),
        }),
      ).toEqual([]);
    });
  });

  test.each([0, 11, 2.5, -1])(
    "refuses a marked point fixed at %s of ten, naming the points it can be",
    (point) => {
      expect(checked({ marked: { label: "Day shown", point } })).toEqual([
        `The ScatterPlot "mornings" marks point ${point}, but its points run from 1 to 10: mark one of them by its place.`,
      ]);
    },
  );

  test("passes a marked point fixed at the first or the last", () => {
    expect(checked({ marked: { label: "Day shown", point: 1 } })).toEqual([]);
    expect(checked({ marked: { label: "Day shown", point: 10 } })).toEqual([]);
  });

  test("refuses a marked point on a plot with no points", () => {
    expect(checked({ points: [] })).toEqual([
      'The ScatterPlot "mornings" marks a point, but has no points: add its points, or leave the mark out.',
    ]);
  });
});

test("the sample passes the Widget check, refused figure and all: refusing is the browser's to show", () => {
  const widget = sampleWidget(scatterPlotSample);
  const { failed, built } = checkReply(replyBuilding(widget));

  expect(failed).toBeUndefined();
  expect(built).toEqual([
    {
      surfaceId: "W1",
      messages: widget,
      amounts: { slope: -0.5, height: 10, day: 3 },
    },
  ]);
});

test("a plot that marks a point it does not have fails the Widget check, and the reason names it", () => {
  const widget = sampleWith((plot) => {
    plot.marked = { label: "Day marked", point: 12 };
  });

  expect(checkReply(replyBuilding(widget)).failed).toBe(
    'The ScatterPlot "mornings" marks point 12, but its points run from 1 to 11: mark one of them by its place.',
  );
});

test("a marked point bound to an amount no slider changes fails the Widget check", () => {
  const widget = sampleWith((plot) => {
    plot.marked = { label: "Day marked", point: { "@path": "/week" } };
  });

  expect(checkReply(replyBuilding(widget)).failed).toBe(
    'The ScatterPlot "mornings" reads /week, which is not on screen: no amount in the data model has that path.',
  );
});

/** Sliders for so many amounts the Student can change. */
const sliders = (count: number) =>
  Array.from({ length: count }, (_, at) => ({
    id: `amount${at}`,
    component: "AmountSlider",
    label: `Amount ${at}`,
    value: { "@path": `/amount${at}` },
    min: 0,
    max: 10,
    step: 1,
  }));

/** A Widget with the winter mornings and so many sliders. */
const morningsWith = (count: number) =>
  sampleWidget({
    ...scatterPlotSample,
    components: [
      {
        id: "root",
        component: "Widget",
        title: "Ten winter mornings",
        children: ["mornings", ...sliders(count).map(({ id }) => id)],
      },
      {
        id: "mornings",
        component: "ScatterPlot",
        ...winterMornings({ marked: undefined }),
      },
      ...sliders(count),
    ],
    startsAt: Object.fromEntries(sliders(count).map(({ id }) => [id, 5])),
  });

test("a ScatterPlot's five rows count towards the Widget pane: with six sliders it is too big", () => {
  expect(checkReply(replyBuilding(morningsWith(5))).failed).toBeUndefined();
  expect(checkReply(replyBuilding(morningsWith(6))).failed).toBe(
    "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
  );
});

test("Lesson 10's What the line expects fits the pane: the best-fit line, the day marked, a guide at the temperature asked about, and its figures in a FigureTable beside it", () => {
  const ask = { "@path": "/ask" };
  const day = { "@path": "/day" };
  const widget = sampleWidget({
    ...scatterPlotSample,
    components: [
      {
        id: "root",
        component: "Widget",
        title: "What the line expects",
        children: ["mornings", "figures", "ask", "day"],
      },
      {
        id: "mornings",
        component: "ScatterPlot",
        ...winterMornings({
          x: {
            label: "Morning temperature, °C",
            lowest: -4,
            highest: 20,
            decimals: 0,
          },
          // Until the slope and mean rules come, the line is fixed at his figures.
          line: { label: "Best fit", intercept: 14.08, slope: -1.11 },
          marked: { label: "Day marked", point: day },
          guides: [{ label: "Temperature asked about", axis: "x", at: ask }],
        }),
      },
      {
        id: "figures",
        component: "FigureTable",
        title: "What the line says",
        columns: [
          {
            heading: "Hot chocolates",
            shownAs: { decimals: 2, percent: false },
          },
        ],
        rows: [
          { label: "Slope", amounts: [-1.11] },
          { label: "Intercept", amounts: [14.08] },
        ],
      },
      {
        id: "ask",
        component: "AmountSlider",
        label: "Temperature to ask about",
        value: ask,
        min: -4,
        max: 20,
        step: 1,
      },
      {
        id: "day",
        component: "AmountSlider",
        label: "Day to mark",
        value: day,
        min: 1,
        max: 10,
        step: 1,
      },
    ],
    startsAt: { ask: 5, day: 3 },
  });

  const { failed, built } = checkReply(replyBuilding(widget));
  expect(failed).toBeUndefined();
  expect(built?.[0]?.amounts).toEqual({ ask: 5, day: 3 });
});

test("Lesson 9's The weather behind both fits the pane: six summer days, each written beside with its temperature, which moves with the weather swing", () => {
  const swing = { "@path": "/swing" };
  const call = (rule: string, ...amounts: unknown[]) => ({
    "@call": rule,
    args: { amounts },
  });
  // Each day's distance from 22 degrees at the full swing, and what else
  // moved its iced coffees and ice creams.
  const distances = [-5, -3, -1, 1, 3, 5];
  const coffees = [-2, 0, 4, -2, 2, -2];
  const iceCreams = [-3, 3, 3, 0, -6, 3];
  const widget = sampleWidget({
    ...scatterPlotSample,
    components: [
      {
        id: "root",
        component: "Widget",
        title: "The weather behind both",
        children: ["days", "swing"],
      },
      {
        id: "days",
        component: "ScatterPlot",
        title: "Six summer days",
        x: {
          label: "Maya's iced coffees",
          lowest: 10,
          highest: 45,
          decimals: 0,
        },
        y: { label: "Ice creams sold", lowest: 15, highest: 65, decimals: 0 },
        points: distances.map((distance, at) => ({
          x: call(
            "add",
            30,
            call("percentage", swing, distance * 200),
            coffees[at],
          ),
          y: call(
            "add",
            40,
            call("percentage", swing, distance * 300),
            iceCreams[at],
          ),
          figure: call("add", 22, call("percentage", swing, distance * 100)),
        })),
        figures: "Temperature, °C",
      },
      {
        id: "swing",
        component: "AmountSlider",
        label: "Weather swing",
        value: swing,
        min: 0,
        max: 1,
        step: 0.25,
      },
    ],
    startsAt: { swing: 1 },
  });

  expect(checkReply(replyBuilding(widget)).failed).toBeUndefined();
});

/** The plot as the view draws it, every amount worked out. */
const drawnMornings = (change: Partial<DrawnPlot> = {}): DrawnPlot => ({
  title: "Ten winter mornings at the cart",
  x: { label: "Morning temperature, °C", lowest: -2, highest: 14, decimals: 1 },
  y: { label: "Hot chocolates sold", lowest: -2, highest: 16, decimals: 0 },
  points: tenMornings,
  ...change,
});

/** The plot drawn, as markup, inside the linked highlighting it lives in. */
const draw = (plot: DrawnPlot) =>
  renderToStaticMarkup(
    createElement(
      LinkedHighlighting,
      null,
      createElement(ScatterPlotDrawing, { plot }),
    ),
  );

const plainText = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, "")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

/** The notes under the plot, one each. */
const notesOf = (markup: string) =>
  [
    ...(
      /<div aria-live="polite"[^>]*>(.*?)<\/div>/.exec(markup)?.[1] ?? ""
    ).matchAll(/<p>(.*?)<\/p>/g),
  ].map(([, note]) => plainText(note));

/** The entries of the key, as a screen reader reads them. */
const keyOf = (markup: string) =>
  [
    ...(
      /<ul aria-label="Key"[^>]*>(.*?)<\/ul>/.exec(markup)?.[1] ?? ""
    ).matchAll(/<li>(.*?)<\/li>/g),
  ].map(([, entry]) =>
    plainText(
      entry.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, ""),
    ),
  );

/** The figures written on one scale's ticks. */
const ticksOf = (markup: string, axis: "x" | "y") =>
  [
    ...markup.matchAll(new RegExp(`data-tick="${axis}"[^>]*>([^<]*)<`, "g")),
  ].map(([, tick]) => tick);

/** Each stroke of a mark in the drawing, as its ends in hundredths. */
const strokesOf = (markup: string, mark: string) =>
  [
    ...(
      new RegExp(`data-mark="${mark}"[^>]*>(.*?)</g>`).exec(markup)?.[1] ?? ""
    ).matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/g),
  ].map((ends) =>
    ends.slice(1).map((end) => Math.round(Number(end) * 100) / 100),
  );

/** The words written beside the points, and beside the marked point's ring. */
const besideOf = (markup: string) =>
  [
    ...markup.matchAll(
      /data-beside="\d+"[^>]*>(.*?)<\/span>(?=<span data-beside|<\/div>)/g,
    ),
  ].map(([, words]) => plainText(words));

const bestFit = { label: "Best fit", intercept: 14.08, slope: -1.11 };

describe("the drawing", () => {
  test("draws his ten mornings with the best-fit line, and no note", () => {
    const markup = draw(drawnMornings({ line: bestFit }));

    expect(markup.match(/data-mark="point"/g)).toHaveLength(10);
    // A halo under each stroke, then the line faint across the plot and full
    // between the first morning and the last.
    expect(strokesOf(markup, "line")).toHaveLength(4);
    expect(notesOf(markup)).toEqual([]);
  });

  test.each<[string, DrawnPlot["points"], string[]]>([
    [
      "one point",
      [{ x: 5, y: 8 }],
      [
        "Best fit is not drawn: a line needs two points or more that differ in x.",
      ],
    ],
    [
      "no points",
      [],
      [
        "There are no points to show.",
        "Best fit is not drawn: a line needs two points or more that differ in x.",
      ],
    ],
    [
      "every x the same",
      Array.from({ length: 10 }, (_, at) => ({ x: 6, y: at })),
      [
        "Best fit is not drawn: a line needs two points or more that differ in x.",
      ],
    ],
    [
      "every point the same",
      Array.from({ length: 10 }, () => ({ x: 6, y: 7 })),
      [
        "Best fit is not drawn: a line needs two points or more that differ in x.",
      ],
    ],
  ])("leaves the line out of %s, with a note", (_, points, notes) => {
    const markup = draw(drawnMornings({ points, line: bestFit }));

    expect(markup).not.toContain('data-mark="line"');
    expect(notesOf(markup)).toEqual(notes);
    expect(markup.match(/data-mark="point"/g) ?? []).toHaveLength(
      points.length,
    );
  });

  test("leaves out a line whose finance rule refused its slope, with a note, and a screen reader hears its figures as none", () => {
    const markup = draw(
      drawnMornings({ line: { ...bestFit, slope: undefined } }),
    );

    expect(markup).not.toContain('data-mark="line"');
    expect(notesOf(markup)).toEqual([
      "Best fit is not drawn: its finance rule refused its amounts.",
    ]);
    expect(keyOf(markup)).toEqual([
      "Best fit: its height where x is 0, 14.08, and its slope, no figure: its finance rule refused these amounts",
    ]);
  });

  test("gives screen readers the line's figures in the key, with the places they need", () => {
    expect(keyOf(draw(drawnMornings({ line: bestFit })))).toEqual([
      "Best fit: its height where x is 0, 14.08, and its slope, −1.11",
    ]);
    expect(
      keyOf(
        draw(
          drawnMornings({
            line: { label: "Your line", intercept: 10, slope: -0.5 },
          }),
        ),
      ),
    ).toEqual(["Your line: its height where x is 0, 10, and its slope, −0.5"]);
  });

  test("shows a dash for a guide whose finance rule refused, with a note, and one note for several", () => {
    const one = draw(
      drawnMornings({
        guides: [
          { label: "Average temperature", axis: "x", at: undefined },
          { label: "Average hot chocolates", axis: "y", at: 7 },
        ],
      }),
    );
    expect(keyOf(one)).toEqual([
      "Average temperature: no figure: its finance rule refused these amounts",
      "Average hot chocolates: 7",
    ]);
    expect(notesOf(one)).toEqual([
      "Average temperature is not drawn: its finance rule refused its amounts.",
    ]);
    expect(one.match(/data-mark="guide"/g)).toHaveLength(1);

    const both = draw(
      drawnMornings({
        guides: [
          { label: "Average temperature", axis: "x", at: undefined },
          { label: "Average hot chocolates", axis: "y", at: undefined },
        ],
      }),
    );
    expect(notesOf(both)).toEqual([
      "2 guides are not drawn: their finance rules refused their amounts.",
    ]);
  });

  test("leaves out a marked point whose finance rule refused, or that is not one of the points, with a note", () => {
    const refused = draw(
      drawnMornings({ marked: { label: "Day shown", point: undefined } }),
    );
    expect(refused).not.toContain('data-mark="ring"');
    expect(notesOf(refused)).toEqual([
      "Day shown is not drawn: its finance rule refused its amounts.",
    ]);
    expect(keyOf(refused)).toEqual([
      "Day shown (no figure: its finance rule refused these amounts, no figure: its finance rule refused these amounts)",
    ]);

    expect(
      notesOf(
        draw(drawnMornings({ marked: { label: "Day shown", point: 11 } })),
      ),
    ).toEqual(["Day shown is not drawn: there is no point 11."]);
  });

  test("leaves out points whose finance rules refused, with one note for several, and a dash in the table", () => {
    const markup = draw(
      drawnMornings({
        points: [
          ...tenMornings.slice(0, 8),
          { x: 11, y: undefined },
          { x: undefined, y: 1 },
        ],
      }),
    );

    expect(markup.match(/data-mark="point"/g)).toHaveLength(8);
    expect(notesOf(markup)).toEqual([
      "2 points are not drawn: their finance rules refused their amounts.",
    ]);
    expect(markup).toContain(
      '<th scope="row">Point 9</th><td>11.0</td><td><span aria-hidden="true">—</span><span class="sr-only">no figure: its finance rule refused these amounts</span></td>',
    );
  });

  test("stretches a scale to hold a point moved past it, and writes its ticks to match", () => {
    expect(ticksOf(draw(drawnMornings()), "y")).toEqual(["0", "5", "10", "15"]);
    const markup = draw(
      drawnMornings({ points: [...tenMornings, { x: 13, y: 30 }] }),
    );
    expect(ticksOf(markup, "y")).toEqual(["0", "10", "20", "30"]);
  });

  test("stretches the y scale to hold a line steered above it, so the line, every stick and the marked day's stick are drawn whole", () => {
    // The sample's own sliders at height 18 and slope 0: the scale runs
    // from −2 to 18, 20 hot chocolates, so 18 sits at the top.
    const up = (hotChocolates: number) =>
      Math.round((100 - ((hotChocolates + 2) / 20) * 100) * 100) / 100;
    const across = (degrees: number) =>
      Math.round(((degrees + 2) / 16) * 100 * 100) / 100;
    const markup = draw(
      drawnMornings({
        line: { label: "Your line", intercept: 18, slope: 0, everyMiss: true },
        marked: { label: "Day marked", point: 3 },
        guides: [{ label: "A frosty morning", axis: "x", at: -1 }],
      }),
    );

    expect(strokesOf(markup, "line").at(-1)).toEqual([
      across(1),
      up(18),
      across(12),
      up(18),
    ]);
    // Day 1 sold 14, four below the line: its stick runs from 14 up to 18.
    expect(strokesOf(markup, "misses")[0]).toEqual([
      across(1),
      up(14),
      across(1),
      up(18),
    ]);
    expect(strokesOf(markup, "gap").at(-1)).toEqual([
      across(4),
      up(12),
      across(4),
      up(18),
    ]);
    expect(markup).toContain('data-mark="crossing"');
  });

  test("cuts the line to the plot where it runs steeply past the points, as the faint guess beyond them", () => {
    // The sample's steepest: height 6 and slope −2, from 10 at −2 degrees to
    // −22 at 14. The scale stretches to −18, the line at the last morning.
    const markup = draw(
      drawnMornings({
        line: { label: "Your line", intercept: 6, slope: -2, everyMiss: true },
      }),
    );
    const [, , faint, full] = strokesOf(markup, "line");

    expect(full).toEqual([18.75, 35.29, 87.5, 100]);
    // From the left edge, where it is 10, to the foot, where it is −18.
    expect(faint).toEqual([0, 17.65, 87.5, 100]);
  });

  test("stretches the y scale to hold the line where an x guide crosses it, so the crossing is always marked", () => {
    // What the line expects, asked about 20 degrees: the line is at −8.12.
    const markup = draw(
      drawnMornings({
        x: {
          label: "Morning temperature, °C",
          lowest: -4,
          highest: 20,
          decimals: 0,
        },
        line: bestFit,
        guides: [{ label: "Temperature asked about", axis: "x", at: 20 }],
      }),
    );

    // The scale runs from −8.12 to 16, so the crossing sits at the foot of
    // the plot, at its right-hand edge.
    expect(
      /data-mark="crossing"[^>]*style="left:([^%]+)%;top:([^%]+)%/
        .exec(markup)
        ?.slice(1)
        .map(Number),
    ).toEqual([100, 100]);
  });

  test("writes the marked point's figures beside its ring, with its label where it has one", () => {
    expect(
      besideOf(
        draw(drawnMornings({ marked: { label: "Day shown", point: 1 } })),
      ),
    ).toEqual(["(1.0, 14)"]);
    const labelled = draw(
      drawnMornings({
        points: [
          ...tenMornings.slice(0, 9),
          { x: 12, y: 1, label: "Day 10, the warmest" },
        ],
        marked: { label: "Day shown", point: 10 },
      }),
    );
    expect(besideOf(labelled)).toEqual(["Day 10, the warmest (12.0, 1)"]);
    expect(keyOf(labelled)).toEqual([
      "Day shown: Day 10, the warmest (12.0, 1)",
    ]);
  });

  test("writes each point's figure beside it, with the places it needs, and in the table under the figures' name", () => {
    const temperatures = [17, 18.25, 21, 23, 25.5, 27];
    const markup = draw(
      drawnMornings({
        points: temperatures.map((figure, at) => ({
          x: at + 1,
          y: at,
          figure,
          ...(at === 0 ? { label: "Day 1" } : {}),
        })),
        figures: "Temperature, °C",
      }),
    );

    expect(besideOf(markup)).toEqual([
      "Day 1: 17",
      "18.25",
      "21",
      "23",
      "25.5",
      "27",
    ]);
    expect(keyOf(markup)).toEqual(["Beside each point: Temperature, °C"]);
    expect(markup).toContain('<th scope="col">Temperature, °C</th>');
    expect(markup).toContain(
      '<th scope="row">Point 2</th><td>2.0</td><td>1</td><td>18.25</td>',
    );
  });

  test("writes a dash beside a point whose figure its finance rule refused", () => {
    const markup = draw(
      drawnMornings({
        points: [
          { x: 1, y: 14, figure: undefined },
          { x: 2, y: 10, figure: 19 },
        ],
        figures: "Temperature, °C",
      }),
    );

    expect(besideOf(markup)).toEqual([
      "—no figure: its finance rule refused these amounts",
      "19",
    ]);
  });

  test("draws a guide dashed, and its swatch in the key across for a y guide and up for an x guide", () => {
    const markup = draw(
      drawnMornings({
        guides: [
          { label: "Average temperature", axis: "x", at: 6.4 },
          { label: "Average hot chocolates", axis: "y", at: 7 },
        ],
      }),
    );

    expect(markup).toMatch(/data-mark="guide"[^>]*>.*?stroke-dasharray:4 3/);
    expect(markup).toContain("h-3 w-0 border-l-2 border-dashed");
    expect(markup).toContain("h-0 w-3 border-t-2 border-dashed");
  });

  test("holds up with every figure below zero", () => {
    const markup = draw(
      drawnMornings({
        x: {
          label: "Change in rate, %",
          lowest: -10,
          highest: -1,
          decimals: 1,
        },
        y: {
          label: "Change in price, %",
          lowest: -30,
          highest: -2,
          decimals: 1,
        },
        points: [
          { x: -9, y: -28 },
          { x: -5, y: -12 },
          { x: -2, y: -4 },
        ],
        line: { label: "Best fit", intercept: 2, slope: 3.2 },
      }),
    );

    expect(markup.match(/data-mark="point"/g)).toHaveLength(3);
    expect(ticksOf(markup, "x")).toEqual(["−10.0", "−7.5", "−5.0", "−2.5"]);
    expect(notesOf(markup)).toEqual([]);
  });
});

describe("the ticks across", () => {
  /**
   * Whether any two neighbouring tick figures touch, as the row draws them:
   * a digit a whole `ch` wide, and a comma a third of one, as near as Inter
   * draws them.
   */
  function touching(scale: { lowest: number; highest: number }, wide: number) {
    const ticks = ticksAcross(scale, wide);
    const placed = ticks.map(({ tick, written }) => {
      const share = (tick - scale.lowest) / (scale.highest - scale.lowest);
      const width =
        written.replaceAll(",", "").length + written.split(",").length / 3;
      const left = share * wide - share * width;
      return { left, right: left + width };
    });
    return placed.some(
      (tick, at) => at > 0 && tick.left < placed[at - 1].right,
    );
  }

  const millions = { lowest: -1_250_000, highest: 98_750_000 };

  test("are four steps or so before the plot is measured, and across a wide plot", () => {
    expect(ticksAcross(millions).map(({ written }) => written)).toEqual([
      "0",
      "25,000,000",
      "50,000,000",
      "75,000,000",
    ]);
    expect(ticksAcross(millions, 120)).toHaveLength(4);
  });

  test("thin out across a narrow plot so long figures never touch, keeping two where two fit", () => {
    // A pane 360 pixels wide leaves the plot about 31 ch of its figures.
    expect(touching(millions, 31)).toBe(false);
    expect(ticksAcross(millions, 31).map(({ written }) => written)).toEqual([
      "0",
      "50,000,000",
    ]);
    expect(touching(millions, 12)).toBe(false);
    expect(ticksAcross(millions, 12)).toHaveLength(1);
  });

  test("keep the sample's temperatures at their steps across a narrow plot", () => {
    expect(
      ticksAcross({ lowest: -2, highest: 14 }, 40).map(
        ({ written }) => written,
      ),
    ).toEqual(["0", "5", "10"]);
  });
});

describe("the words beside the points", () => {
  const plot = { left: 0, right: 100, top: 0, bottom: 100 };
  const box = (left: number, top: number, width = 20, height = 5) => ({
    left,
    top,
    right: left + width,
    bottom: top + height,
  });

  test("keep their room unless they land on words kept before them, the marked point's first", () => {
    expect(
      crowdedOut(plot, [
        { place: 3, box: box(12, 12) },
        { place: 0, box: box(10, 10) },
        { place: 5, box: box(50, 50) },
      ]),
    ).toEqual(new Set([3]));
  });

  test("are crowded out where they would leave the plot", () => {
    expect(
      crowdedOut(plot, [
        { place: 1, box: box(10, 97) },
        { place: 2, box: box(85, 10) },
        { place: 3, box: box(10, 10) },
      ]),
    ).toEqual(new Set([1, 2]));
  });
});
