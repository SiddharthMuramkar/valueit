import { describe, expect, test } from "vitest";
import {
  LineChartApi,
  placeWriter,
  pointNamesFor,
} from "@/widgets/blocks/line-chart/api";
import { lineChartSample } from "@/widgets/blocks/line-chart/sample";
import {
  bandAcross,
  drawnScale,
  labelSpots,
  markerAcross,
  placesFor,
  runsOf,
  scaleMarks,
} from "@/widgets/blocks/line-chart/view";
import { sampleWidget } from "@/widgets/building-blocks";
import { runFinanceRule } from "@/widgets/finance-rules";
import { checkReply } from "@/widgets/widget-reply";

// The sample and the figures are Fundamentals of Finance Lesson 9's W3,
// "Finding the rate inside the price": his promise of 30 a year for ten
// years and 1,000 at the end, worth so much at each rate from 0.5% to 4.5%,
// against today's price of 1,043.76.

type Chart = Record<string, unknown> & {
  points: number[];
  lines: Record<string, unknown>[];
  figures: Record<string, unknown>[];
};

/** The sample's chart, as its properties: what the schema reads. */
function sampleChart() {
  const piece = lineChartSample.components.find(
    ({ component }) => component === "LineChart",
  );
  const {
    id: _id,
    component: _component,
    ...chart
  } = structuredClone(piece ?? {});
  return chart as Chart;
}

const reads = (chart: unknown) => LineChartApi.schema.safeParse(chart);

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its chart changed. */
function sampleWith(change: (chart: Chart) => void) {
  const components = structuredClone(lineChartSample.components);
  const chart = components.find(({ id }) => id === "values");
  if (chart) change(chart as Chart);
  return sampleWidget({ ...lineChartSample, components });
}

describe("the figures, as the design's first setting gives them", () => {
  const promise = [...Array.from({ length: 9 }, () => 30), 1030];
  const valueAt = (rate: number) =>
    runFinanceRule("presentValueOfPayments", [...promise, rate]);

  test.each([
    [0.5, 1243.26],
    [1, 1189.43],
    [1.5, 1138.33],
    [2, 1089.83],
    [2.5, 1043.76],
    [3, 1000],
    [3.5, 958.42],
    [4, 918.89],
    [4.5, 881.31],
  ])("the promise at %f%% is worth %f", (rate, worth) => {
    expect(valueAt(rate)).toBeCloseTo(worth, 2);
  });

  test("at 2% the gap to the price is 46.07, and at 3% it falls below zero, to −43.76", () => {
    expect(runFinanceRule("subtract", [valueAt(2), 1043.76])).toBeCloseTo(
      46.07,
      2,
    );
    expect(runFinanceRule("subtract", [valueAt(3), 1043.76])).toBeCloseTo(
      -43.76,
      2,
    );
  });

  test("the sample draws the line at the design's nine rates, inside its scale, with the price as a flat line", () => {
    const chart = LineChartApi.schema.parse(sampleChart());

    expect(chart.points).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5]);
    expect(chart.lowest).toBeLessThan(valueAt(4.5));
    expect(chart.highest).toBeGreaterThan(valueAt(0.5));
    expect(chart.lines[1]).toEqual({
      label: "Price today",
      tone: "grey",
      amounts: [1043.76],
    });
  });
});

describe("the schema", () => {
  test("takes the sample's chart: a flat line, a marker, a figure below zero past 2.5%, a long name and a refused rule", () => {
    expect(reads(sampleChart()).success).toBe(true);
  });

  /** The sample's chart with its first line changed. */
  const firstLine = (change: Record<string, unknown>) => {
    const chart = sampleChart();
    const [first, ...others] = chart.lines;
    return { ...chart, lines: [{ ...first, ...change }, ...others] };
  };

  const line = (label: string, tone: string) => ({
    label,
    tone,
    amounts: [1, 2],
  });

  const { title: _title, ...untitled } = sampleChart();
  const { shownAs: _shownAs, ...unwritten } = sampleChart();

  test.each<[string, unknown]>([
    ["one point", { ...sampleChart(), points: [1] }],
    [
      "31 points",
      { ...sampleChart(), points: Array.from({ length: 31 }, (_, at) => at) },
    ],
    ["a point that is not a number", { ...sampleChart(), points: [1, "2"] }],
    ["no lines", { ...sampleChart(), lines: [] }],
    [
      "six lines",
      {
        ...sampleChart(),
        lines: ["royal", "green", "plum", "rust", "grey", "royal"].map(
          (tone, at) => line(`Line ${at}`, tone),
        ),
      },
    ],
    ["a line with no amounts", firstLine({ amounts: [] })],
    ["a line with no tone", firstLine({ tone: undefined })],
    ["a line in a tone not of the five", firstLine({ tone: "teal" })],
    ["a line with an empty label", firstLine({ label: "  " })],
    [
      "five figures",
      {
        ...sampleChart(),
        figures: Array.from({ length: 5 }, (_, at) => ({
          label: `Figure ${at}`,
          amount: at,
        })),
      },
    ],
    [
      "a figure written with five places",
      {
        ...sampleChart(),
        figures: [
          { label: "Gap", amount: 1, shownAs: { decimals: 5, percent: false } },
        ],
      },
    ],
    [
      "a stretch with one end",
      { ...sampleChart(), stretch: { label: "Span", between: [1] } },
    ],
    [
      "a stretch with three ends",
      { ...sampleChart(), stretch: { label: "Span", between: [1, 2, 3] } },
    ],
    ["a marker with no place", { ...sampleChart(), marker: { label: "At" } }],
    ["a chart with no title", untitled],
    ["a chart that does not say how its amounts are written", unwritten],
    ["an empty axis", { ...sampleChart(), axis: "" }],
    ["a property charts do not have", { ...sampleChart(), note: "Hi" }],
  ])("refuses %s", (_, chart) => {
    expect(reads(chart).success).toBe(false);
  });
});

test("a LineChart takes five rows of the Widget pane, whatever it holds", () => {
  expect(LineChartApi.rows()).toBe(5);
  expect(LineChartApi.rowsNote).toBe("A LineChart takes five rows.");
});

describe("the check", () => {
  /** The sample's chart, changed and read, as the check is given it. */
  const checked = (change: Partial<Chart> = {}) =>
    LineChartApi.check(
      "values",
      LineChartApi.schema.parse({ ...sampleChart(), ...change }),
    );

  const across = (label: string, tone: string, count = 9) => ({
    label,
    tone,
    amounts: Array.from({ length: count }, (_, at) => at),
  });

  test("passes the sample, and a marker or stretch bound to a slider wherever it is", () => {
    expect(checked()).toEqual([]);
    expect(
      checked({
        stretch: {
          label: "Span",
          between: [{ "@path": "/from" }, { "@path": "/to" }],
        },
      }),
    ).toEqual([]);
  });

  test("refuses points that do not rise, naming where they fall back", () => {
    expect(checked({ points: [0.5, 1, 1, 2, 2.5, 3, 3.5, 4, 4.5] })).toEqual([
      'The LineChart "values" has its points out of order at 1 then 1: give the points in rising order, each larger than the one before.',
    ]);
    expect(
      checked({
        points: [4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5],
        stretch: undefined,
      }),
    ).toEqual([
      'The LineChart "values" has its points out of order at 4.5 then 4: give the points in rising order, each larger than the one before.',
    ]);
  });

  test("refuses a stretch with an end fixed outside the points, naming the end", () => {
    expect(checked({ stretch: { label: "Span", between: [0.25, 4] } })).toEqual(
      [
        'The LineChart "values" has an end of its stretch at 0.25, outside its points, which run from 0.5 to 4.5: put it between them, or add points to reach it.',
      ],
    );
  });

  test("refuses a line whose amounts do not match the points, and passes one amount alone as a flat line", () => {
    expect(
      checked({
        lines: [
          across("Value of the promise", "royal", 8),
          across("Two", "green", 1),
        ],
      }),
    ).toEqual([
      'The LineChart "values" has 9 points, but its line "Value of the promise" has 8 amounts: give each line one amount for each point, or one alone for a flat line.',
    ]);
  });

  test("refuses a chart of flat lines alone, and four lines across the points", () => {
    expect(checked({ lines: [across("Flat", "grey", 1)] })).toEqual([
      'The LineChart "values" has no line across its points, only flat lines: give at least one line one amount for each point.',
    ]);
    expect(
      checked({
        lines: ["royal", "green", "plum", "rust"].map((tone) =>
          across(`In ${tone}`, tone),
        ),
      }),
    ).toEqual([
      'The LineChart "values" has 4 lines across its points: draw no more than three, and the rest as flat lines or another Widget.',
    ]);
  });

  test("refuses two lines across the points in one tone, though a flat line may share one", () => {
    expect(
      checked({
        lines: [
          across("Actual", "royal"),
          across("Expected", "royal"),
          across("Level", "royal", 1),
        ],
      }),
    ).toEqual([
      'The LineChart "values" draws more than one line across its points in royal: give each a tone of its own.',
    ]);
  });

  test("refuses two things with one label, however capitalised or spaced, since words could not point at one of them", () => {
    expect(
      checked({
        figures: [
          { label: "price  today", amount: 1 },
          { label: "Rate Tried", amount: 2 },
        ],
      }),
    ).toEqual([
      'The LineChart "values" has more than one thing labelled "price  today": give each line, figure, marker and stretch a label of its own.',
      'The LineChart "values" has more than one thing labelled "Rate tried": give each line, figure, marker and stretch a label of its own.',
    ]);
  });

  test("refuses names that do not match the points, and two points of one name", () => {
    expect(checked({ names: ["AAA", "AA"] })).toEqual([
      'The LineChart "values" has 9 points, but 2 names: give each point one name, or leave the names out.',
    ]);
    expect(
      checked({
        names: ["A", "B", "C", "D", "E", "F", "G", "H", "a"],
      }),
    ).toEqual([
      'The LineChart "values" names more than one point "a": give each point a name of its own.',
    ]);
  });

  test("refuses a scale that does not run upwards", () => {
    expect(checked({ lowest: 1000, highest: 1000 })).toEqual([
      'The LineChart "values" has a scale from 1000 to 1000: make its highest larger than its lowest.',
    ]);
  });

  test("refuses a marker fixed outside the points", () => {
    expect(checked({ marker: { label: "Rate tried", at: 5 } })).toEqual([
      'The LineChart "values" has its marker at 5, outside its points, which run from 0.5 to 4.5: put it between them, or add points to reach it.',
    ]);
  });

  test("refuses more than two flat lines", () => {
    expect(
      checked({
        lines: [
          across("Value of the promise", "royal"),
          ...["One", "Two", "Three"].map((label) => across(label, "grey", 1)),
        ],
      }),
    ).toEqual([
      'The LineChart "values" has 3 flat lines: draw no more than two, and write the rest as figures under the chart.',
    ]);
  });

  test("refuses a stretch with the same amount at both ends, fixed or bound, since it would shade nothing", () => {
    const refusal =
      'The LineChart "values" gives its stretch the same amount at both ends: give it two different ends, or mark the one place with the marker.';
    expect(checked({ stretch: { label: "Span", between: [2, 2] } })).toEqual([
      refusal,
    ]);
    expect(
      checked({
        stretch: {
          label: "Span",
          between: [{ "@path": "/rate" }, { "@path": "/rate" }],
        },
      }),
    ).toEqual([refusal]);
  });

  test("refuses a label that is the words for a point on a line, however its minus or commas are typed, since one set of words would light two things", () => {
    expect(
      checked({
        figures: [{ label: "Value of the promise, 2%", amount: 1 }],
      }),
    ).toEqual([
      'The LineChart "values" labels something "Value of the promise, 2%", the words that point at one of the points on its line "Value of the promise": give it a label of its own.',
    ]);
    expect(
      checked({
        points: [-1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3],
        stretch: undefined,
        marker: { label: "value of the promise, -1%", at: 0 },
      }),
    ).toEqual([
      'The LineChart "values" labels something "value of the promise, -1%", the words that point at one of the points on its line "Value of the promise": give it a label of its own.',
    ]);
  });

  test("refuses points so close together that they are written alike", () => {
    expect(
      checked({
        points: [0.00001, 0.00002, 1, 2, 3, 4, 5, 6, 7],
        percent: false,
        stretch: undefined,
        marker: undefined,
        figures: [],
      }),
    ).toEqual([
      'The LineChart "values" has more than one point written 0, with up to four places after the point: space the points further apart, or number them 1, 2, 3 and name them.',
    ]);
    // Named points are written by their names.
    expect(
      checked({
        points: [0.00001, 0.00002, 1, 2, 3, 4, 5, 6, 7],
        names: ["A", "B", "C", "D", "E", "F", "G", "H", "I"],
        stretch: undefined,
        marker: undefined,
        figures: [],
      }),
    ).toEqual([]);
  });

  test("refuses a figure drawn as a dot on a marker the chart does not have", () => {
    const { marker: _marker, ...unmarked } = sampleChart();
    expect(
      LineChartApi.check("values", LineChartApi.schema.parse(unmarked)),
    ).toEqual([
      'The LineChart "values" draws its figure "Value at the rate tried" as a dot on the marker, but has no marker: add a marker, or leave out dot.',
    ]);
  });
});

test("the sample passes the Widget check, refused rule and all: refusing is the browser's to show", () => {
  const widget = sampleWidget(lineChartSample);
  const { failed, built } = checkReply(replyBuilding(widget));

  expect(failed).toBeUndefined();
  expect(built).toEqual([
    { surfaceId: "W1", messages: widget, amounts: { rate: 2 } },
  ]);
});

test("a chart whose line has fewer amounts than points fails the Widget check, and the reason names the line", () => {
  const short = sampleWith((chart) => {
    chart.lines[0].amounts = [1, 2, 3];
  });

  expect(checkReply(replyBuilding(short)).failed).toBe(
    'The LineChart "values" has 9 points, but its line "Value of the promise" has 3 amounts: give each line one amount for each point, or one alone for a flat line.',
  );
});

test("a chart whose points fall back fails the Widget check", () => {
  const falling = sampleWith((chart) => {
    chart.points = [0.5, 1, 1.5, 2, 1.5, 3, 3.5, 4, 4.5];
  });

  expect(checkReply(replyBuilding(falling)).failed).toBe(
    'The LineChart "values" has its points out of order at 2 then 1.5: give the points in rising order, each larger than the one before.',
  );
});

test("a chart over years, its stretch bound to two sliders that reach past its points, passes the Widget check, and its band is cut at the points or left out", () => {
  const years = Array.from({ length: 10 }, (_, at) => 2015 + at);
  const slider = (id: string) => ({
    id,
    component: "AmountSlider",
    label: id,
    value: { "@path": `/${id}` },
    min: 2000,
    max: 2050,
    step: 1,
  });
  const widget = sampleWidget({
    components: [
      {
        id: "root",
        component: "Widget",
        title: "Sales by year",
        children: ["sales", "from", "to"],
      },
      {
        id: "sales",
        component: "LineChart",
        title: "Sales each year",
        axis: "Year",
        points: years,
        lowest: 0,
        highest: 100,
        shownAs: { decimals: 0, percent: false },
        lines: [
          { label: "Sales", tone: "royal", amounts: years.map((_, at) => at) },
        ],
        stretch: {
          label: "Years chosen",
          between: [{ "@path": "/from" }, { "@path": "/to" }],
        },
      },
      slider("from"),
      slider("to"),
    ],
    startsAt: { from: 2030, to: 2040 },
    words: "",
  });

  expect(checkReply(replyBuilding(widget)).failed).toBeUndefined();
  expect(bandAcross([2030, 2040], years)).toBeUndefined();
  expect(bandAcross([2040, 2020], years)).toEqual({
    start: (5 / 9) * 100,
    end: 100,
  });
});

/** The sample with so many sliders under its chart. */
function chartWith(count: number) {
  const sliders = Array.from({ length: count }, (_, at) => ({
    id: `amount${at}`,
    component: "AmountSlider",
    label: `Amount ${at}`,
    value: { "@path": `/amount${at}` },
    min: 0,
    max: 10,
    step: 1,
  }));
  return sampleWidget({
    ...lineChartSample,
    components: [
      {
        id: "root",
        component: "Widget",
        title: "Finding the rate inside the price",
        children: ["values", ...sliders.map(({ id }) => id)],
      },
      ...lineChartSample.components.filter(
        ({ component }) => component === "LineChart",
      ),
      ...sliders,
    ],
    startsAt: Object.fromEntries(sliders.map(({ id }) => [id, 5])),
  });
}

test("a LineChart's rows count towards the Widget pane: it and five sliders fit, and six are too many", () => {
  const withTheRate = (count: number) => {
    const widget = chartWith(count);
    // The chart reads the rate, so the first slider moves it.
    return JSON.parse(
      JSON.stringify(widget).replaceAll('"/rate"', '"/amount0"'),
    );
  };

  expect(checkReply(replyBuilding(withTheRate(5))).failed).toBeUndefined();
  expect(checkReply(replyBuilding(withTheRate(6))).failed).toBe(
    "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
  );
});

describe("where the drawing puts things", () => {
  test("the scale is the one given, stretched to take in an amount past it", () => {
    expect(drawnScale({ lowest: 850, highest: 1250 }, [900, 1100])).toEqual({
      lowest: 850,
      highest: 1250,
    });
    expect(
      drawnScale({ lowest: 0, highest: 100 }, [-40, undefined, 140]),
    ).toEqual({ lowest: -40, highest: 140 });
  });

  test("a scale with no height, where every amount is the same, opens around it", () => {
    expect(drawnScale({ lowest: 50, highest: 50 }, [50, 50])).toEqual({
      lowest: 45,
      highest: 55,
    });
    expect(drawnScale({ lowest: 0, highest: 0 }, [])).toEqual({
      lowest: -1,
      highest: 1,
    });
  });

  test.each<[number, number, number[], number]>([
    [850, 1250, [900, 1000, 1100, 1200], 0],
    [-40, 140, [0, 50, 100], 0],
    [-1234.5, -10, [-1000, -750, -500, -250], 0],
    [0.013, 0.0145, [0.013, 0.0135, 0.014, 0.0145], 4],
    [0, 1, [0, 0.25, 0.5, 0.75, 1], 2],
  ])(
    "a scale from %f to %f is marked at round amounts",
    (lowest, highest, marks, places) => {
      expect(scaleMarks({ lowest, highest })).toEqual({ marks, places });
    },
  );

  test("a point the finance rule refused breaks its line in two, and a point alone is a run of its own", () => {
    const at = (across: number) => ({ across, down: 50 });
    expect(runsOf([at(0), at(25), undefined, at(75), at(100)])).toEqual([
      [at(0), at(25)],
      [at(75), at(100)],
    ]);
    expect(runsOf([undefined, at(50), undefined])).toEqual([[at(50)]]);
    expect(runsOf([undefined, undefined])).toEqual([]);
  });

  test("a scale too narrow for round marks of four places is marked with as many places as it needs, never twice at one height", () => {
    const { marks, places } = scaleMarks(
      drawnScale({ lowest: 1, highest: 1.0000001 }, []),
    );
    expect(marks.length).toBeGreaterThanOrEqual(3);
    expect(new Set(marks.map((mark) => mark.toFixed(places))).size).toBe(
      marks.length,
    );
  });

  test("a number is written with the fewest places that write it whole, up to four unless told otherwise", () => {
    expect(
      [0.5, 1, 2.25, 100000, 0.0001, 1 / 3].map((n) => placesFor(n)),
    ).toEqual([1, 0, 2, 0, 4, 4]);
    expect(placesFor(0.0000025, 12)).toBe(7);
  });

  describe("a place along the bottom is written", () => {
    test("as a year, without a comma", () => {
      const write = placeWriter([2015, 2016, 2024]);
      expect([2015, 2020, 2024].map(write)).toEqual(["2015", "2020", "2024"]);
    });

    test("below zero with a true minus, and with its percent sign", () => {
      const write = placeWriter([-5, 0, 5], true);
      expect([-5, -0.5, 0, 5].map(write)).toEqual(["−5%", "−0.5%", "0%", "5%"]);
    });

    test("with the places it was given, up to four, and no minus where it rounds to nothing", () => {
      const write = placeWriter([0, 1]);
      expect([0.5, 2.25, 1 / 3, -0.00001].map(write)).toEqual([
        "0.5",
        "2.25",
        "0.3333",
        "0",
      ]);
    });

    test("with its digits grouped, every point alike, where a point reaches 10,000", () => {
      const write = placeWriter([0, 2500, 5000, 10000]);
      expect([0, 2500, 10000].map(write)).toEqual(["0", "2,500", "10,000"]);
    });
  });

  test("words point at a point as the bottom writes it, as a keyboard types it, or by its name", () => {
    expect(pointNamesFor({ points: [2015, 2020], percent: false })).toEqual([
      ["2015"],
      ["2020"],
    ]);
    expect(pointNamesFor({ points: [-5, 0, 5], percent: true })).toEqual([
      ["−5%", "-5%"],
      ["0%"],
      ["5%"],
    ]);
    expect(pointNamesFor({ points: [5000, 10000] })).toEqual([
      ["5,000", "5000"],
      ["10,000", "10000"],
    ]);
    expect(pointNamesFor({ points: [1, 2], names: ["AAA", "AA"] })).toEqual([
      ["AAA"],
      ["AA"],
    ]);
  });

  describe("the stretch's band", () => {
    const points = [1, 2, 3, 4, 5];

    test("lies between its ends, in percent across, either way round", () => {
      expect(bandAcross([2, 4], points)).toEqual({ start: 25, end: 75 });
      expect(bandAcross([4, 2], points)).toEqual({ start: 25, end: 75 });
    });

    test("is cut at the first or last point where an end lies past it", () => {
      expect(bandAcross([0, 3], points)).toEqual({ start: 0, end: 50 });
      expect(bandAcross([3, 12], points)).toEqual({ start: 50, end: 100 });
      expect(bandAcross([-4, 18], points)).toEqual({ start: 0, end: 100 });
    });

    test("is left out where both ends lie past the same end, or it has no width", () => {
      expect(bandAcross([12, 18], points)).toBeUndefined();
      expect(bandAcross([18, 12], points)).toBeUndefined();
      expect(bandAcross([-3, 0], points)).toBeUndefined();
      expect(bandAcross([5, 9], points)).toBeUndefined();
      expect(bandAcross([3, 3], points)).toBeUndefined();
    });

    test("is left out where a finance rule refused an end", () => {
      expect(bandAcross([2, undefined], points)).toBeUndefined();
      expect(bandAcross([], points)).toBeUndefined();
    });
  });

  test("the marker stands at its place within the points, and nowhere past them", () => {
    const points = [1, 2, 3, 4, 5];
    expect(markerAcross(2, points)).toBe(25);
    expect(markerAcross(1, points)).toBe(0);
    expect(markerAcross(5, points)).toBe(100);
    expect(markerAcross(0.5, points)).toBeUndefined();
    expect(markerAcross(12, points)).toBeUndefined();
    expect(markerAcross(undefined, points)).toBeUndefined();
  });

  const evenly = (count: number) =>
    Array.from({ length: count }, (_, at) => (at / (count - 1)) * 100);

  const chosen = (across: number[], words: string[], rem: number) =>
    labelSpots(across, words, rem).map(({ at }) => words[at]);

  test("along the bottom, every point is written where there is room, and every second where there is not", () => {
    const rates = [
      "0.5%",
      "1%",
      "1.5%",
      "2%",
      "2.5%",
      "3%",
      "3.5%",
      "4%",
      "4.5%",
    ];

    expect(chosen(evenly(9), rates, 30)).toEqual(rates);
    expect(chosen(evenly(9), rates, 15)).toEqual([
      "0.5%",
      "1.5%",
      "2.5%",
      "3.5%",
      "4.5%",
    ]);
  });

  test("the last point is always written, in place of the one before it where they would touch", () => {
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];

    expect(chosen(evenly(12), months, 15)).toEqual([
      "January",
      "May",
      "December",
    ]);
  });

  test("no label reaches past the drawing, however long the names, and none touches the next", () => {
    const long = Array.from(
      { length: 6 },
      (_, at) => `Below investment grade, rating ${at + 1}`,
    );
    for (const rem of [15, 30]) {
      const spots = labelSpots(evenly(6), long, rem);
      expect(spots.length).toBeGreaterThanOrEqual(2);
      for (const [place, spot] of spots.entries()) {
        expect(spot.start).toBeGreaterThanOrEqual(0);
        expect(spot.start + spot.width).toBeLessThanOrEqual(100);
        const before = spots[place - 1];
        if (before)
          expect(spot.start).toBeGreaterThanOrEqual(
            before.start + before.width,
          );
      }
    }
  });

  test("points spaced by value, close together at the start, are written where they clear each other", () => {
    // Years ahead: now, 6 months, 1, 2, 3, 4, 5, 6, 7 and 10 years.
    const years = [0, 0.5, 1, 2, 3, 4, 5, 6, 7, 10];
    const across = years.map((year) => year * 10);
    const words = years.map(String);
    const spots = labelSpots(across, words, 15);

    expect(spots.at(-1)?.at).toBe(years.length - 1);
    for (const [place, spot] of spots.entries()) {
      const before = spots[place - 1];
      if (before)
        expect(spot.start).toBeGreaterThanOrEqual(before.start + before.width);
    }
  });
});
