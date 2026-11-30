import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LabelledBarsApi } from "@/widgets/blocks/labelled-bars/api";
import {
  besideName,
  labelledBarsSample,
  longName,
} from "@/widgets/blocks/labelled-bars/sample";
import {
  barSpan,
  type Chart as DrawnChart,
  inRun,
  LabelledBarsChart,
  placeOf,
  stretched,
} from "@/widgets/blocks/labelled-bars/view";
import { sampleWidget } from "@/widgets/building-blocks";
import { checkReply } from "@/widgets/widget-reply";

// The figures are Statistics for Finance Lesson 9's twelve lottery draws:
// each the correlation of a draw's last digit with Maya's weekly sales, with
// the 5% test passed past 0.63 either way.

type Chart = Record<string, unknown> & {
  bars: Record<string, unknown>[];
  lines: Record<string, unknown>[];
  marked: Record<string, unknown>;
};

/** The sample's chart, as its properties: what the schema reads. */
function sampleChart(): Chart {
  const piece = labelledBarsSample.components.find(
    ({ component }) => component === "LabelledBars",
  );
  const {
    id: _id,
    component: _component,
    ...chart
  } = structuredClone(piece ?? {});
  return chart as Chart;
}

const reads = (chart: unknown) => LabelledBarsApi.schema.safeParse(chart);

const bar = (label: string, amount: unknown, extra = {}) => ({
  label,
  amount,
  tone: "royal",
  ...extra,
});

/** A second figure for a bar, written as a whole number. */
const beside = (label: string, amount: unknown = 47) => ({
  beside: { label, amount, shownAs: { decimals: 0, percent: false } },
});

/** The 5% test's two lines, as fixed figures. */
const passLines = [
  { label: "Passes the 5% test", amount: 0.63 },
  { label: "Passes the 5% test, below zero", amount: -0.63 },
];

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its chart changed. */
function sampleWith(change: (chart: Chart) => void) {
  const components = structuredClone(labelledBarsSample.components);
  const chart = components.find(({ id }) => id === "draws");
  if (chart) change(chart as Chart);
  return sampleWidget({ ...labelledBarsSample, components });
}

describe("the schema", () => {
  test("takes the sample's chart: twelve bars, below zero and at zero, a long name with a second figure, a run bound to a slider and lines bound to one, one worked out by a finance rule", () => {
    expect(reads(sampleChart()).success).toBe(true);
  });

  /** The sample's chart with its first bar changed. */
  const firstBar = (change: Record<string, unknown>) => {
    const chart = sampleChart();
    const [first, ...others] = chart.bars;
    return { ...chart, bars: [{ ...first, ...change }, ...others] };
  };

  const without = (key: string) => {
    const { [key]: _, ...rest } = sampleChart();
    return rest;
  };

  test.each<[string, unknown]>([
    ["no bars", { ...sampleChart(), bars: [] }],
    [
      "a thirteenth bar",
      { ...sampleChart(), bars: [...sampleChart().bars, bar("Draw 13", 0.2)] },
    ],
    ["a bar with no tone", firstBar({ tone: undefined })],
    ["a bar in a tone not of the five", firstBar({ tone: "teal" })],
    ["a bar with an empty name", firstBar({ label: " " })],
    ["a bar with no amount", firstBar({ amount: undefined })],
    [
      "a second figure that does not say how it is written",
      firstBar({ beside: { label: "Heads", amount: 47 } }),
    ],
    [
      "a second figure written with five places",
      firstBar({
        beside: {
          label: "Heads",
          amount: 47,
          shownAs: { decimals: 5, percent: false },
        },
      }),
    ],
    ["a scale whose low end is above zero", { ...sampleChart(), lowest: 0.1 }],
    ["a scale whose high end is zero", { ...sampleChart(), highest: 0 }],
    ["a chart with no low end", without("lowest")],
    ["a chart with no title", without("title")],
    [
      "a chart that does not say how its figures are written",
      without("shownAs"),
    ],
    [
      "a chart whose figures are written with five places",
      { ...sampleChart(), shownAs: { decimals: 5, percent: false } },
    ],
    [
      "a third line",
      {
        ...sampleChart(),
        lines: [...sampleChart().lines, { label: "Zero", amount: 0 }],
      },
    ],
    ["an empty list of lines", { ...sampleChart(), lines: [] }],
    [
      "a mark with no last place",
      { ...sampleChart(), marked: { label: "Searched", from: 1 } },
    ],
    [
      "a divider, which LabelledBars leaves to the bars' tones",
      { ...sampleChart(), divider: { after: 6, label: "Investment grade" } },
    ],
  ])("refuses %s", (_, chart) => {
    expect(reads(chart).success).toBe(false);
  });
});

describe("the rows of the Widget pane", () => {
  /** The rows a chart of these bars takes, with no run marked and no lines. */
  const rowsFor = (bars: unknown[]) =>
    LabelledBarsApi.rows(
      LabelledBarsApi.schema.parse({
        ...sampleChart(),
        bars,
        marked: undefined,
        lines: undefined,
      }),
    );

  /** So many bars with short names. */
  const short = (count: number, extra = {}) =>
    Array.from({ length: count }, (_, at) => bar(`Draw ${at + 1}`, 0.1, extra));

  test.each([
    [1, 2],
    [3, 2],
    [4, 3],
    [6, 3],
    [7, 4],
    [12, 5],
  ])(
    "%i bars with short names take %i rows: one, and one more for every three bars",
    (count, taken) => {
      expect(rowsFor(short(count))).toBe(taken);
    },
  );

  test("a bar with a second figure takes two lines, its figure's and its second figure's, so twelve such bars take nine rows", () => {
    expect(rowsFor(short(3, beside("New price")))).toBe(3);
    expect(rowsFor(short(12, beside("New price")))).toBe(9);
  });

  test("a bar's name takes a line for every 32 characters of it", () => {
    const named = (length: number) =>
      [1, 2, 3].map((place) =>
        bar(`${place} `.padEnd(length, "x"), 0.1, { tone: "plum" }),
      );

    expect(rowsFor(named(32))).toBe(2);
    expect(rowsFor(named(33))).toBe(3);
    expect(rowsFor(named(65))).toBe(4);
  });

  test("a second figure's long name takes a line for every 20 characters of it and its figure, under the bar's figure", () => {
    // 50 characters and a figure: three lines under the bar's figure.
    expect(rowsFor([bar("Draw 8", -0.76, beside(besideName))])).toBe(3);
    // A long name beside it takes no more lines than its second figure does.
    expect(rowsFor([bar(longName, -0.76, beside(besideName))])).toBe(3);
  });

  test("the sample's twelve draws take six rows: eleven short names, and the eighth's long name and second figure, four lines", () => {
    expect(
      LabelledBarsApi.rows(LabelledBarsApi.schema.parse(sampleChart())),
    ).toBe(6);
  });
});

describe("the check", () => {
  const checked = (change: Partial<Chart> = {}) =>
    LabelledBarsApi.check(
      "draws",
      LabelledBarsApi.schema.parse({ ...sampleChart(), ...change }),
    );

  const twice = (label: string) =>
    `The LabelledBars "draws" names more than one bar, line or mark "${label}": give each a name of its own, so words point at one. Names that differ only in case, spaces or apostrophes are the same name.`;

  test("passes the sample's chart", () => {
    expect(checked()).toEqual([]);
  });

  test("refuses two bars of one name, a line named as a bar, a mark named as a line and a second figure named as a bar, once each, since words could not point at one of them", () => {
    expect(
      checked({
        bars: [
          bar("Draw 1", -0.06),
          bar("Draw 1", 0.21),
          bar("Draw 1", 0),
          bar("Draw 4", -0.15, beside("Heads")),
          bar("Draw 4, Heads", 0.12),
        ],
        lines: [
          { label: "Draw 1", amount: 0.63 },
          { label: "Searched", amount: -0.63 },
        ],
      }),
    ).toEqual([twice("Draw 1"), twice("Draw 4, Heads"), twice("Searched")]);
  });

  test("refuses names that differ only in case, spaces or a curly apostrophe, as words find them by one name", () => {
    expect(
      checked({
        bars: [
          bar("Draw 1", -0.06),
          bar("draw  1", 0.21),
          bar("Maya's cart", 0.12),
          bar("Maya’s Cart", 0.55),
        ],
        marked: undefined,
      }),
    ).toEqual([twice("Draw 1"), twice("Maya's cart")]);
  });

  test("refuses a bar, second figure, line or mark named with a closing bracket, which words cannot point at", () => {
    const bracketed = (label: string) =>
      `The LabelledBars "draws" names "${label}" with a ")", which words cannot point at: name it without brackets.`;

    expect(
      checked({
        bars: [
          bar("With the right (a call, paid 5)", 0.5),
          bar("Call", 0.2, beside("Pays (at the strike)")),
        ],
        marked: { label: "Picked (one)", from: 1, to: 1 },
        lines: [{ label: "Average (both)", amount: 0.35 }],
      }),
    ).toEqual([
      bracketed("With the right (a call, paid 5)"),
      bracketed("Call, Pays (at the strike)"),
      bracketed("Average (both)"),
      bracketed("Picked (one)"),
    ]);
  });

  test("refuses a fixed bar or line off the scale, saying how far to take the scale, but leaves an amount the Student sets to the drawing", () => {
    expect(
      checked({
        lowest: -0.5,
        highest: 0.6,
        bars: [
          bar("Draw 8", -0.76),
          bar("Draw 10", 0.55),
          bar("Draw 13", { "@path": "/searched" }),
        ],
        marked: undefined,
        lines: [
          passLines[0],
          {
            label: "Passes the 5% test, below zero",
            amount: { "@call": "subtract", args: { amounts: [0, 0.63] } },
          },
        ],
      }),
    ).toEqual([
      `The LabelledBars "draws" has its bar "Draw 8" at -0.76, below its scale's low end of -0.5: lower lowest to -0.76 or below.`,
      `The LabelledBars "draws" has its line "Passes the 5% test" at 0.63, above its scale's high end of 0.6: raise highest to 0.63 or above.`,
    ]);
  });

  test("refuses a scale of fixed figures so wide that every bar is a sliver, saying how far to bring it in", () => {
    expect(checked({ lowest: -1000, highest: 1000, lines: passLines })).toEqual(
      [
        'The LabelledBars "draws" has a scale from -1000 to 1000, but its bars and lines reach no further than 0.76 from zero, so every bar is a sliver: bring lowest in to -0.76 or a little below, and highest to 0.63 or a little above.',
      ],
    );
    expect(
      checked({
        lowest: -10,
        highest: 10,
        bars: [bar("Loss", -0.5), bar("Smaller loss", -0.2)],
        marked: undefined,
        lines: undefined,
      }),
    ).toEqual([
      'The LabelledBars "draws" has a scale from -10 to 10, but its bars and lines reach no further than 0.5 from zero, so every bar is a sliver: bring lowest in to -0.5 or a little below, and highest to a little above zero.',
    ]);
  });

  test("leaves a wide scale alone where a bar or line moves with the Student, or where every figure is zero", () => {
    // The sample's lines are bound to the pass mark the Student sets.
    expect(checked({ lowest: -1000, highest: 1000 })).toEqual([]);
    expect(
      checked({
        lowest: 0,
        highest: 100,
        bars: [bar("Draw 1", 0), bar("Draw 2", 0)],
        marked: undefined,
        lines: undefined,
      }),
    ).toEqual([]);
  });

  test("refuses a fixed end of the run that is not a bar's place, and a run that ends before it starts", () => {
    expect(checked({ marked: { label: "Searched", from: 0, to: 13 } })).toEqual(
      [
        'The LabelledBars "draws" marks a run at place 0, but its bars are at places 1 to 12: mark whole places from 1 to 12.',
        'The LabelledBars "draws" marks a run at place 13, but its bars are at places 1 to 12: mark whole places from 1 to 12.',
      ],
    );
    expect(
      checked({ marked: { label: "Searched", from: 2.5, to: 3 } }),
    ).toEqual([
      'The LabelledBars "draws" marks a run at place 2.5, but its bars are at places 1 to 12: mark whole places from 1 to 12.',
    ]);
    expect(checked({ marked: { label: "Searched", from: 8, to: 3 } })).toEqual([
      'The LabelledBars "draws" marks a run from place 8 to place 3: give from a place at or before to.',
    ]);
  });

  test("passes one bar alone, and bars that are all the same", () => {
    expect(
      checked({
        lowest: -0.1,
        highest: 0.1,
        bars: [bar("Draw 1", -0.06)],
        marked: undefined,
        lines: undefined,
      }),
    ).toEqual([]);
    expect(
      checked({
        bars: [bar("Draw 1", 0.2), bar("Draw 2", 0.2), bar("Draw 3", 0.2)],
      }),
    ).toEqual([]);
  });
});

describe("the Widget check", () => {
  test("passes the sample, and the Widget it builds starts with one draw searched and the pass mark at the 5% test", () => {
    const widget = sampleWidget(labelledBarsSample);
    const { failed, built } = checkReply(replyBuilding(widget));

    expect(failed).toBeUndefined();
    expect(built).toEqual([
      {
        surfaceId: "W1",
        messages: widget,
        amounts: { searched: 1, passMark: 0.63 },
      },
    ]);
  });

  // The edge case beyond the outline: a bar whose finance rule refuses its
  // amounts. The browser shows it as a dash; the reply is not wrong for it.
  test("passes a bar whose finance rule refuses its amounts: showing the refusal is the browser's", () => {
    const refused = sampleWith((chart) => {
      chart.bars[2].amount = {
        "@call": "presentValue",
        args: { amounts: [1, -1, 5] },
      };
    });

    expect(checkReply(replyBuilding(refused)).failed).toBeUndefined();
  });

  test("fails a chart with two bars of one name, and the reason names it", () => {
    const twice = sampleWith((chart) => {
      chart.bars[1].label = "Draw 1";
    });

    expect(checkReply(replyBuilding(twice)).failed).toBe(
      'The LabelledBars "draws" names more than one bar, line or mark "Draw 1": give each a name of its own, so words point at one. Names that differ only in case, spaces or apostrophes are the same name.',
    );
  });

  test("fails a chart whose fixed bar runs past its scale, and the reason says how to widen it", () => {
    const past = sampleWith((chart) => {
      chart.lowest = -0.5;
    });

    expect(checkReply(replyBuilding(past)).failed).toBe(
      `The LabelledBars "draws" has its bar "${longName}" at -0.76, below its scale's low end of -0.5: lower lowest to -0.76 or below.`,
    );
  });

  test("fails a run bound to an amount no slider changes", () => {
    const unbound = sampleWith((chart) => {
      chart.marked.to = { "@path": "/drawn" };
    });

    expect(checkReply(replyBuilding(unbound)).failed).toBe(
      'The LabelledBars "draws" reads /drawn, which is not on screen: no amount in the data model has that path.',
    );
  });

  /** Sliders for so many amounts the Student can change. */
  const sliders = (count: number) =>
    Array.from({ length: count }, (_, at) => ({
      id: `amount${at}`,
      component: "AmountSlider",
      label: `Amount ${at}`,
      value: { "@path": `/amount${at}` },
      min: 1,
      max: 12,
      step: 1,
    }));

  /** The twelve draws, searched by the first of so many sliders. */
  const twelveDrawsWith = (count: number, change: Partial<Chart> = {}) =>
    sampleWidget({
      ...labelledBarsSample,
      components: [
        {
          id: "root",
          component: "Widget",
          title: "Twelve lottery draws",
          children: ["draws", ...sliders(count).map(({ id }) => id)],
        },
        {
          ...sampleChart(),
          id: "draws",
          component: "LabelledBars",
          marked: { label: "Searched", from: 1, to: { "@path": "/amount0" } },
          lines: passLines,
          ...change,
        },
        ...sliders(count),
      ],
      startsAt: Object.fromEntries(sliders(count).map(({ id }) => [id, 1])),
    });

  test("its rows count towards the Widget pane: with short names, twelve bars and six sliders are too many", () => {
    const shortNames = {
      bars: sampleChart().bars.map((_, at) =>
        bar(`Draw ${at + 1}`, at === 7 ? -0.76 : 0.1),
      ),
    };

    expect(
      checkReply(replyBuilding(twelveDrawsWith(5, shortNames))).failed,
    ).toBeUndefined();
    expect(
      checkReply(replyBuilding(twelveDrawsWith(6, shortNames))).failed,
    ).toBe(
      "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
    );
  });

  test("the lines a long name and a second figure take count too: the sample's twelve draws and five sliders are too many", () => {
    expect(
      checkReply(replyBuilding(twelveDrawsWith(4))).failed,
    ).toBeUndefined();
    expect(checkReply(replyBuilding(twelveDrawsWith(5))).failed).toBe(
      "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
    );
  });

  test("passes with the accessibility label A2UI allows on every piece", () => {
    const labelled = sampleWith((chart) => {
      chart["@accessibility"] = { label: "Twelve draws" };
    });

    expect(checkReply(replyBuilding(labelled)).failed).toBeUndefined();
  });
});

// The drawing sums: where a mark sits on the scale, never a figure a Lesson
// states.
describe("the drawing sums", () => {
  const scale = { lowest: -1, highest: 1 };

  test("put zero inside a scale of both signs, and run a bar from it, leftward below zero", () => {
    expect(placeOf(0, scale)).toBe(50);
    expect(barSpan(-0.76, scale)).toEqual({
      zero: 50,
      length: 38,
      leftward: true,
    });
    expect(barSpan(0.55, scale)).toEqual({
      zero: 50,
      length: 27.5,
      leftward: false,
    });
  });

  test("draw a bar at zero with no length, and a bar of a tiny amount with a little", () => {
    expect(barSpan(0, scale)).toEqual({ zero: 50, length: 0, leftward: false });
    expect(barSpan(0.01, scale)?.length).toBeCloseTo(0.5);
  });

  test("draw no bar where a finance rule refused the figure, and leave the scale as it was", () => {
    expect(barSpan(undefined, scale)).toBeUndefined();
    expect(stretched(scale, [undefined, 0.21])).toEqual(scale);
  });

  test("stretch the scale to take in a figure the Student takes past it, at either end", () => {
    expect(stretched({ lowest: 0, highest: 1 }, [-0.5, 0.2])).toEqual({
      lowest: -0.5,
      highest: 1,
    });
    expect(stretched(scale, [1.5])).toEqual({ lowest: -1, highest: 1.5 });
  });

  test("mark the bars whose places fall in the run, and none where an end of the run was refused", () => {
    expect([1, 2, 3].map((place) => inRun(place, 1, 2))).toEqual([
      true,
      true,
      false,
    ]);
    expect(inRun(6, 6, 6)).toBe(true);
    expect(inRun(1, 1, undefined)).toBe(false);
  });
});

// The chart as the browser draws it, from amounts as they stand: a refused
// finance rule's amount is no figure at all.
describe("the chart drawn", () => {
  const chartOf = (change: Partial<DrawnChart>): DrawnChart => ({
    title: "Each draw",
    shownAs: { decimals: 2, percent: false },
    lowest: -1,
    highest: 1,
    bars: [],
    ...change,
  });

  const drawn = (chart: DrawnChart) =>
    renderToStaticMarkup(createElement(LabelledBarsChart, { chart }));

  /** The drawing, which only the eye reads, before the table. */
  const drawingOf = (markup: string) =>
    markup.slice(0, markup.indexOf("<table"));

  /** The table a screen reader reads in place of the drawing. */
  const tableOf = (markup: string) => markup.slice(markup.indexOf("<table"));

  /** A bar's row in the drawing, by its place, counted from 1. */
  const rowOf = (markup: string, place: number) =>
    drawingOf(markup).match(
      new RegExp(`<div data-place="${place}"[^>]*>(.*?)</div>`),
    )?.[1] ?? "";

  /** Each part of a style, as a number: left, right and width in percent. */
  const asNumbers = (style = "") =>
    Object.fromEntries(
      style.split(";").map((part) => {
        const [key, value] = part.split(":");
        return [key, Number.parseFloat(value)];
      }),
    );

  /** Where a row's bar is placed in its track. */
  const barIn = (row: string) =>
    asNumbers(
      row.match(/<span[^>]*style="([^"]*)"><span[^>]*data-bar=""/)?.[1],
    );

  /** Where the zero line stands. */
  const zeroIn = (markup: string) =>
    asNumbers(markup.match(/<span data-zero=""[^>]*style="([^"]*)"/)?.[1]);

  /** Where a line across the bars stands. */
  const lineIn = (markup: string, label: string) =>
    asNumbers(
      markup.match(
        new RegExp(`style="([^"]*)"><span[^>]*data-line="${label}"`),
      )?.[1],
    );

  const words = (markup: string) =>
    markup
      .replace(/<[^>]+>/g, " ")
      .replaceAll("&#x27;", "'")
      .replace(/\s+/g, " ")
      .trim();

  const noFigure = "no figure: its finance rule refused these amounts";

  test("a refused bar, second figure and line show a dash, say so to a screen reader, and draw neither bar nor line", () => {
    const markup = drawn(
      chartOf({
        bars: [
          { label: "Fine", amount: 0.5, tone: "royal" },
          {
            label: "Refused",
            amount: undefined,
            tone: "royal",
            beside: {
              label: "Also refused",
              amount: undefined,
              shownAs: { decimals: 0, percent: false },
            },
          },
        ],
        lines: [
          { label: "Average", amount: 0.25 },
          { label: "Refused line", amount: undefined },
        ],
      }),
    );

    expect(rowOf(markup, 1)).toContain("data-bar");
    expect(rowOf(markup, 2)).not.toContain("data-bar");
    expect(words(rowOf(markup, 2))).toBe(
      `Refused — ${noFigure} Also refused — ${noFigure}`,
    );
    expect(drawingOf(markup)).toContain('data-line="Average"');
    expect(drawingOf(markup)).not.toContain('data-line="Refused line"');

    const table = tableOf(markup);
    expect(words(table)).toContain(
      `Refused — ${noFigure} Also refused — ${noFigure}`,
    );
    expect(words(table)).toContain(`Line: Refused line — ${noFigure}`);
    // On screen the dash alone; the words are for a screen reader.
    expect(table).toContain('<span aria-hidden="true">—</span>');
  });

  test("a figure the Student takes past the scale stretches it: zero moves along, and every bar and line stays on the chart", () => {
    const markup = drawn(
      chartOf({
        lowest: 0,
        highest: 10,
        bars: [
          { label: "Fixed", amount: 5, tone: "royal" },
          { label: "Moved", amount: -200, tone: "plum" },
        ],
        lines: [{ label: "Taken past", amount: 30 }],
      }),
    );
    // On the scale from −200 to 30, zero is 200 of the 230 along.
    const zero = (200 / 230) * 100;

    expect(zeroIn(markup)).toEqual({ left: expect.closeTo(zero) });
    expect(barIn(rowOf(markup, 1))).toEqual({
      left: expect.closeTo(zero),
      width: expect.closeTo((5 / 230) * 100),
      "min-width": 2,
    });
    // Held at zero, it reaches the chart's left end and no further.
    expect(barIn(rowOf(markup, 2))).toEqual({
      right: expect.closeTo(100 - zero),
      width: expect.closeTo(zero),
      "min-width": 2,
    });
    expect(lineIn(markup, "Taken past")).toEqual({ left: expect.closeTo(100) });
  });

  test("a tiny bar below zero is held at zero, so its sliver grows leftward, away from the zero line", () => {
    const markup = drawn(
      chartOf({
        bars: [
          { label: "Tiny below", amount: -0.002, tone: "rust" },
          { label: "Tiny above", amount: 0.002, tone: "royal" },
        ],
      }),
    );

    expect(barIn(rowOf(markup, 1))).toEqual({
      right: 50,
      width: expect.closeTo(0.1),
      "min-width": 2,
    });
    expect(barIn(rowOf(markup, 2))).toEqual({
      left: 50,
      width: expect.closeTo(0.1),
      "min-width": 2,
    });
  });

  test("bars all at zero on a scale from zero draw no length, from a zero line at the scale's left end", () => {
    const markup = drawn(
      chartOf({
        lowest: 0,
        highest: 1,
        bars: [1, 2, 3].map((place) => ({
          label: `Zero ${place}`,
          amount: 0,
          tone: "green" as const,
        })),
      }),
    );

    expect(zeroIn(markup)).toEqual({ left: 0 });
    for (const place of [1, 2, 3])
      expect(barIn(rowOf(markup, place))).toEqual({
        left: 0,
        width: 0,
        "min-width": 0,
      });
    expect(markup).not.toContain("NaN");
  });
});
