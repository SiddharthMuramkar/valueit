import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { HistogramApi } from "@/widgets/blocks/histogram/api";
import { histogramSample } from "@/widgets/blocks/histogram/sample";
import {
  binOf,
  countInto,
  edgeScales,
  edgesWritten,
  figureRoom,
  HistogramFigure,
  type HistogramProps,
  placeOf,
} from "@/widgets/blocks/histogram/view";
import { rowsTakenBy, sampleWidget } from "@/widgets/building-blocks";
import { FinanceRuleError, runFinanceRule } from "@/widgets/finance-rules";
import { checkReply } from "@/widgets/widget-reply";

// The figures come from Statistics for Finance Lesson 18's first Widget:
// Maya's next year, twelve trials of her sales growth put through her income
// statement, in bins of 500 dollars from 12,500 to 21,000. The sample adds a
// year off the pitch, a loss of 12,500, below every bin.

type Sampled = ReturnType<typeof sampleHistogram>;

/** The sample's histogram, as its properties: what the schema reads. */
function sampleHistogram() {
  const piece = histogramSample.components.find(
    ({ component }) => component === "Histogram",
  );
  const {
    id: _id,
    component: _component,
    ...histogram
  } = structuredClone(piece ?? {});
  return histogram as Record<string, unknown> & {
    values: unknown[];
    markers: Record<string, unknown>[];
    spread: Record<string, unknown>;
  };
}

const reads = (histogram: unknown) => HistogramApi.schema.safeParse(histogram);

/**
 * An amount of the sample worked out the way the browser does, with the
 * finance rules, at the amounts the Student has set: no figure where a rule
 * refused the amounts it was given.
 */
function worked(
  amount: unknown,
  set: Record<string, number>,
): number | undefined {
  if (typeof amount === "number") return amount;
  const piece = amount as {
    "@path"?: string;
    "@call"?: string;
    args?: { amounts: unknown[] };
  };
  if (piece["@path"]) return set[piece["@path"].replace(/^\//, "")];
  const inputs = (piece.args?.amounts ?? []).map((inner) => worked(inner, set));
  if (inputs.some((input) => input === undefined)) return undefined;
  try {
    return runFinanceRule(String(piece["@call"]), inputs as number[]);
  } catch (refusal) {
    if (refusal instanceof FinanceRuleError) return undefined;
    throw refusal;
  }
}

const opening = { guess: 12, stray: 8 };

/** The sample's bins. */
const trialBins = { firstBinStart: 12500, binWidth: 500, bins: 17 };

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its histogram changed. */
function sampleWith(change: (histogram: Sampled) => void) {
  const components = structuredClone(histogramSample.components);
  const histogram = components.find(({ id }) => id === "trials");
  if (histogram) change(histogram as Sampled);
  return sampleWidget({ ...histogramSample, components });
}

describe("the sample, at its opening setting", () => {
  const values = sampleHistogram().values.map((value) =>
    worked(value, opening),
  );

  test("gives the brief's twelve trials, from 15,060 to 18,440, with trial 1 at 18,180, the year off the pitch at −12,500, and no figure for the year dated before today", () => {
    expect(values).toEqual([
      18180,
      16620,
      16360,
      17400,
      16360,
      15580,
      16880,
      15060,
      18440,
      17140,
      15320,
      15840,
      -12500,
      undefined,
    ]);
  });

  test("marks the brief's base case, 16,620, and trial 1, and shades the reach of the draws, from a growth of 4% to 20%", () => {
    const { markers, spread } = sampleHistogram();

    expect(
      markers.map(({ label, amount }) => [label, worked(amount, opening)]),
    ).toEqual([
      ["Base case", 16620],
      ["Trial 1", 18180],
    ]);
    expect([worked(spread.low, opening), worked(spread.high, opening)]).toEqual(
      [14540, 18700],
    );
  });

  test("counts two trials in each of six bins, and the year off the pitch in the first, leaving out the year with no figure", () => {
    expect(countInto(values, trialBins)).toEqual({
      counts: [1, 0, 0, 0, 0, 2, 2, 2, 2, 2, 0, 2, 0, 0, 0, 0, 0],
      below: 1,
      above: 0,
      refused: 1,
    });
  });

  test("with no stray, piles all twelve trials onto the base case", () => {
    const still = { guess: 12, stray: 0 };
    const piled = sampleHistogram().values.map((value) => worked(value, still));

    expect(new Set(piled.slice(0, 12))).toEqual(new Set([16620]));
    expect(countInto(piled, trialBins).counts).toEqual([
      1, 0, 0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });
});

describe("the drawing sums", () => {
  test("a value takes the bin whose lower edge is at or below it, so one on an edge goes in the bin above", () => {
    expect(binOf(12500, trialBins)).toEqual({ at: 0 });
    expect(binOf(12999.99, trialBins)).toEqual({ at: 0 });
    expect(binOf(13000, trialBins)).toEqual({ at: 1 });
    expect(binOf(16620, trialBins)).toEqual({ at: 8 });
  });

  test("a value on an edge floating point holds just below it still takes the bin above", () => {
    const tenths = { firstBinStart: 0, binWidth: 0.1, bins: 5 };

    expect(binOf(0.3, tenths)).toEqual({ at: 3 });
    expect(binOf(0.7 - 0.4, tenths)).toEqual({ at: 3 });
  });

  test("a value below the first bin is counted in the first, and one past the last in the last, saying which side it lies off", () => {
    expect(binOf(-12500, trialBins)).toEqual({ at: 0, off: "below" });
    expect(binOf(12499, trialBins)).toEqual({ at: 0, off: "below" });
    expect(binOf(30000, trialBins)).toEqual({ at: 16, off: "above" });
  });

  test("the last bin takes the value at its own top edge, which lies on the bins", () => {
    expect(binOf(21000, trialBins)).toEqual({ at: 16 });
  });

  test("bins below zero take values below zero: operating margins in bins of 20 points from −100%", () => {
    const margins = { firstBinStart: -100, binWidth: 20, bins: 10 };

    expect(binOf(-45, margins)).toEqual({ at: 2 });
    expect(binOf(-100, margins)).toEqual({ at: 0 });
    expect(binOf(36.25, margins)).toEqual({ at: 6 });
    expect(countInto([-45, 22, 31.5, 36.25, 40], margins).counts).toEqual([
      0, 0, 1, 0, 0, 0, 3, 1, 0, 0,
    ]);
  });

  test("a value whose finance rule refused its amounts is not counted, and is told apart", () => {
    expect(
      countInto([16620, undefined, Number.NaN, "x", 13000], trialBins),
    ).toMatchObject({ refused: 3, below: 0, above: 0 });
    expect(
      countInto([16620, undefined], trialBins).counts.reduce((a, b) => a + b),
    ).toBe(1);
  });

  test("one value fills one bin, and no values leave every bin empty", () => {
    expect(countInto([16620], trialBins).counts[8]).toBe(1);
    expect(countInto([], trialBins)).toEqual({
      counts: Array.from({ length: 17 }, () => 0),
      below: 0,
      above: 0,
      refused: 0,
    });
  });

  test("a mark sits by its share of the way along the bins, or says which side of them it lies off", () => {
    expect(placeOf(12500, trialBins)).toBe(0);
    expect(placeOf(21000, trialBins)).toBe(1);
    expect(placeOf(16750, trialBins)).toBe(0.5);
    expect(placeOf(12460, trialBins)).toBe("below");
    expect(placeOf(21001, trialBins)).toBe("above");
  });

  test("a mark a hair past an end of the bins, as floating point works it out, sits on that end", () => {
    const hundreds = { firstBinStart: 0, binWidth: 100, bins: 3 };

    expect(placeOf(0.1 * 3 * 1000, hundreds)).toBe(1);
    expect(binOf(0.1 * 3 * 1000, hundreds)).toEqual({ at: 2 });
    expect(placeOf(-1e-12, hundreds)).toBe(0);
    expect(placeOf(300.001, hundreds)).toBe("above");
  });

  test.each([
    [17, 5, 0, [0, 5, 10, 17]],
    [17, 3, 0, [0, 3, 6, 9, 12, 17]],
    [15, 2, 0, [0, 2, 4, 6, 8, 10, 12, 15]],
    [20, 5, 0, [0, 5, 10, 15, 20]],
    [3, 1, 0, [0, 1, 2, 3]],
    [4, 1, 0, [0, 1, 2, 3, 4]],
    [10, 2, 5, [0, 3, 5, 7, 10]],
    [10, 6, 5, [0, 10]],
  ])(
    "of %i bins, written every %i edges from edge %i, the scale writes the edges %j, leaving out one nearer an end than that",
    (bins, every, anchor, edges) => {
      expect(edgesWritten(bins, every, anchor)).toEqual(edges);
    },
  );
});

/**
 * Where each written edge's figure lies across a plot so many ems of the
 * scale's figures wide, each as wide as the widest: the first right of its
 * edge, the last left of its own, and each between centred on its edge.
 */
function edgeBoxes(edges: number[], bins: number, room: number, wide: number) {
  return edges.map((at) => {
    const x = (at / bins) * wide;
    if (at === 0) return [x, x + room];
    if (at === bins) return [x - room, x];
    return [x - room / 2, x + room / 2];
  });
}

/** The scales of design 0, its sample, design 1, design 5's margins and design 9's growth. */
const scaled = [
  ["the sample's 17 bins of 500", 17, ["12,500", "21,000"], 0],
  ["design 1's 15 bins of 500", 15, ["13,500", "21,000"], 0],
  ["17 bins of 500 written to 2 decimals", 17, ["21,000.00"], 0],
  ["20 bins of percents from −100% to 2 decimals", 20, ["−100.00%"], 10],
  ["design 5's margins, 10 bins of 20 from −100", 10, ["−100", "100"], 5],
  ["design 9's growth, 6 bins of 2.5% from −5%", 6, ["−5.0%", "10.0%"], 2],
] as const;

describe("the scale beneath the bins", () => {
  test.each(scaled)(
    "for %s, writes only edges whose figures stand apart and inside the plot, at every width from the narrowest pane to the widest",
    (_, bins, widest, anchor) => {
      const room = Math.max(...widest.map(figureRoom));
      const scales = edgeScales(bins, room, anchor);
      // From 15 to 80 ems of the scale's figures: about 180 to 960 pixels.
      for (let wide = 15; wide <= 80; wide += 0.5) {
        const { edges } = scales.findLast(({ from }) => from <= wide) ?? {};
        const boxes = edgeBoxes(edges ?? [], bins, room, wide);

        expect(boxes[0][0]).toBeGreaterThanOrEqual(0);
        expect(boxes.at(-1)?.[1]).toBeLessThanOrEqual(wide);
        for (const [place, [left]] of boxes.entries()) {
          if (place === 0) continue;
          expect(left - boxes[place - 1][1], `${wide} ems`).toBeGreaterThan(
            0.5,
          );
        }
      }
    },
  );

  test("writes more edges as the plot widens, the narrowest the first and last alone", () => {
    const scales = edgeScales(17, figureRoom("21,000"));

    expect(scales[0]).toEqual({ from: 0, edges: [0, 17] });
    expect(scales.map(({ from }) => from)).toEqual(
      scales.map(({ from }) => from).toSorted((a, b) => a - b),
    );
    for (const [place, { edges }] of scales.entries()) {
      if (place > 0)
        expect(edges.length).toBeGreaterThan(scales[place - 1].edges.length);
    }
    expect(scales.at(-1)?.edges).toHaveLength(18);
  });

  test("where the bins cross zero, writes the zero edge whenever it writes any between the ends", () => {
    for (const { edges } of edgeScales(10, figureRoom("−100"), 5).slice(1))
      expect(edges).toContain(5);
  });

  test("gives a figure a little more room than Inter's two thirds of an em for each digit and its minus, a quarter for a comma or point, nine tenths for a percent", () => {
    expect(figureRoom("21,000")).toBeCloseTo(5 * 0.7 + 0.3);
    expect(figureRoom("−2.5%")).toBeCloseTo(2 * 0.7 + 0.3 + 0.7 + 0.95);
  });
});

/**
 * Maya's eleven May days, from Statistics for Finance Lessons 6 and 7, in
 * bins of 50 dollars from 0 to 850, drawn with these properties changed, as
 * markup a screen reader and the eye read.
 */
const drawn = (change: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(HistogramFigure, {
      props: {
        label: "Maya's May days",
        counted: "Days",
        firstBinStart: 0,
        binWidth: 50,
        bins: 17,
        shownAs: { decimals: 0, percent: false },
        values: [170, 140, 185, 205, 180, 230, 195, 215, 260, 190, 200],
        ...change,
      } as HistogramProps,
    }),
  );

/** The words of some markup, its style rules left out. */
const wordsOf = (markup: string) =>
  markup.replace(/<style[^>]*>[^<]*<\/style>/g, "").replace(/<[^>]+>/g, "");

describe("the drawn histogram", () => {
  test("where a finance rule refused a value, a marker or a band end, shows a dash and tells a screen reader there is no figure", () => {
    const markup = drawn({
      values: [170, 140, undefined, 205, undefined],
      markers: [
        { label: "Median", amount: 180 },
        { label: "Average", amount: undefined },
      ],
      spread: { label: "Middle half", low: 170, high: undefined },
    });
    const refused =
      '<span aria-hidden="true">—</span><span class="sr-only">no figure: its finance rule refused these amounts</span>';

    expect(wordsOf(markup)).toContain(
      "2 values have no figure, as a finance rule refused the amounts it was given, and are not counted.",
    );
    expect(markup).toContain(
      `Average <span class="font-semibold tabular-nums">${refused}`,
    );
    expect(wordsOf(markup)).toContain(
      "Middle half: 170 to —no figure: its finance rule refused these amounts",
    );
    // A band with an end that has no figure is not shaded.
    expect(markup).not.toContain("data-band=");
  });

  test("with nothing counted in any bin, says so across the empty bins", () => {
    const uncounted = {
      values: undefined,
      counts: Array.from({ length: 17 }, () => 0),
    };

    expect(wordsOf(drawn(uncounted))).toContain("Nothing counted");
    expect(wordsOf(drawn({}))).not.toContain("Nothing counted");
  });

  test("writes its edges with no more decimals than they need, so a band's 182.5 leaves the bins reading 150 to 200, as words point at them", () => {
    const markup = drawn({
      shownAs: { decimals: 1, percent: false },
      markers: [{ label: "Lowest", amount: 140 }],
      spread: { label: "Middle half", low: 182.5, high: 217.5 },
    });

    expect(markup).toContain('<th scope="row">150 to 200</th>');
    expect(markup).toContain('data-edge="17"');
    expect(wordsOf(markup)).toContain("850");
    expect(wordsOf(markup)).not.toContain("850.0");
    expect(wordsOf(markup)).toContain("Middle half: 182.5 to 217.5");
  });

  test("draws a marker a hair past the last edge, as floating point works it out, on that edge, and does not call it off the bins", () => {
    const markup = drawn({
      bins: 6,
      values: [150],
      markers: [{ label: "Highest", amount: 0.1 * 3 * 1000 }],
    });

    expect(markup).toContain('data-marker="Highest"');
    expect(wordsOf(markup)).not.toContain("the bins");
  });

  test("leaves the counts off the bars in a pane too narrow to read them, and writes the scale's edges only as the pane's width has room for", () => {
    const markup = drawn({});
    const scale = `[data-scale="${/data-scale="([^"]+)"/.exec(markup)?.[1]}"]`;

    expect(markup).toMatch(
      /@container \(max-width: [\d.]+rem\) \{ \[data-scale="[^"]+"\] \[data-count\] \{ display: none; \} \}/,
    );
    // At any width the first and last edges are written; more only from
    // the width where they fit.
    expect(markup).toContain(
      `}${scale} [data-edge] { display: none; } ${scale} [data-edge="0"], ${scale} [data-edge="17"] { display: block; }\n@container (min-width: `,
    );
    expect(markup.match(/<span data-edge="\d+"/g)).toHaveLength(18);
  });

  test("where the bins cross zero, writes the zero edge in every scale with an edge between the ends: design 5's margins from −100%", () => {
    const markup = drawn({
      firstBinStart: -100,
      binWidth: 20,
      bins: 10,
      shownAs: { decimals: 0, percent: true },
      values: [-45, 22, 31.5, 36.25, 40],
    });
    const wider =
      markup.match(
        /@container \(min-width: [\d.]+rem\) \{ [^{]+\{ display: none; \} [^{]+\{ display: block; \} \}/g,
      ) ?? [];

    expect(wider.length).toBeGreaterThan(1);
    for (const scale of wider) expect(scale).toContain('[data-edge="5"]');
    expect(markup).toContain('<span data-edge="5"');
    expect(wordsOf(markup)).toContain("−100%");
  });
});

describe("the schema", () => {
  test("takes the sample's histogram: twelve worked-out trials and a loss, two markers and a band", () => {
    expect(reads(sampleHistogram()).success).toBe(true);
  });

  test("takes the counts in place of values, as a run made ahead gives them", () => {
    const { values: _values, ...counted } = sampleHistogram();

    expect(
      reads({ ...counted, counts: Array.from({ length: 17 }, () => 0) })
        .success,
    ).toBe(true);
  });

  const { label: _label, ...unnamed } = sampleHistogram();
  const { counted: _counted, ...uncounted } = sampleHistogram();
  const { shownAs: _shownAs, ...unwritten } = sampleHistogram();

  test.each<[string, unknown]>([
    ["two bins", { ...sampleHistogram(), bins: 2 }],
    ["twenty-one bins", { ...sampleHistogram(), bins: 21 }],
    ["half a bin", { ...sampleHistogram(), bins: 3.5 }],
    ["bins no width wide", { ...sampleHistogram(), binWidth: 0 }],
    ["bins less than no width wide", { ...sampleHistogram(), binWidth: -500 }],
    [
      "a first bin given as a path",
      { ...sampleHistogram(), firstBinStart: { "@path": "/start" } },
    ],
    [
      "101 values",
      { ...sampleHistogram(), values: Array.from({ length: 101 }, () => 1) },
    ],
    ["two counts", { ...sampleHistogram(), counts: [1, 2] }],
    [
      "twenty-one counts",
      { ...sampleHistogram(), counts: Array.from({ length: 21 }, () => 1) },
    ],
    [
      "a third marker",
      {
        ...sampleHistogram(),
        markers: [
          ...sampleHistogram().markers,
          { label: "Median", amount: 16490 },
        ],
      },
    ],
    [
      "a marker with no name",
      { ...sampleHistogram(), markers: [{ label: " ", amount: 16490 }] },
    ],
    [
      "a marker with a tone, which the histogram sets itself",
      {
        ...sampleHistogram(),
        markers: [{ label: "Median", amount: 16490, tone: "plum" }],
      },
    ],
    [
      "a band with no high end",
      {
        ...sampleHistogram(),
        spread: { label: "Middle half", low: 15346 },
      },
    ],
    ["a histogram with no name", unnamed],
    ["a name of spaces alone", { ...sampleHistogram(), label: "   " }],
    ["no word for what the bars count", uncounted],
    ["no word on how its figures are written", unwritten],
    [
      "a property histograms do not have",
      { ...sampleHistogram(), curve: true },
    ],
  ])("refuses %s", (_, histogram) => {
    expect(reads(histogram).success).toBe(false);
  });
});

test("a Histogram takes five rows of the Widget pane, whatever it holds", () => {
  const { values: _values, markers: _markers, ...bare } = sampleHistogram();

  expect(rowsTakenBy("Histogram", sampleHistogram())).toBe(5);
  expect(
    rowsTakenBy("Histogram", {
      ...bare,
      spread: undefined,
      counts: Array.from({ length: 17 }, () => 0),
    }),
  ).toBe(5);
});

describe("the check", () => {
  const checked = (change: Record<string, unknown>) =>
    HistogramApi.check(
      "trials",
      HistogramApi.schema.parse({ ...sampleHistogram(), ...change }),
    );
  const { values: _values, ...noValues } = sampleHistogram();
  const countedAhead = (counts: unknown[]) =>
    HistogramApi.check(
      "trials",
      HistogramApi.schema.parse({ ...noValues, counts }),
    );
  const seventeen = (count: unknown) => [
    count,
    ...Array.from({ length: 16 }, () => 1),
  ];

  test("passes the sample's histogram, and seventeen counts for seventeen bins", () => {
    expect(checked({})).toEqual([]);
    expect(countedAhead(seventeen(0))).toEqual([]);
  });

  test("refuses values and counts together, and neither, and values that are none", () => {
    expect(checked({ counts: seventeen(1) })).toEqual([
      'The Histogram "trials" has both values and counts: give it the values to count, or the counts made ahead, not both.',
    ]);
    expect(
      HistogramApi.check("trials", HistogramApi.schema.parse(noValues)),
    ).toEqual([
      'The Histogram "trials" has nothing to count: give it the values to count, or the count in each bin.',
    ]);
    expect(checked({ values: [] })).toEqual([
      'The Histogram "trials" has no values: give it at least one value to count, or the count in each bin.',
    ]);
  });

  test("refuses a count for each bin but one, naming both", () => {
    expect(countedAhead(seventeen(1).slice(1))).toEqual([
      'The Histogram "trials" has 17 bins, but 16 counts: give one count for each bin, left to right.',
    ]);
  });

  test("refuses a fixed count below zero or less than whole, but leaves a count the Student sets to its slider", () => {
    expect(countedAhead(seventeen(-2))).toEqual([
      'The Histogram "trials" has a count of -2: a count is a whole number, zero or more.',
    ]);
    expect(countedAhead(seventeen(2.5))).toEqual([
      'The Histogram "trials" has a count of 2.5: a count is a whole number, zero or more.',
    ]);
    expect(countedAhead(seventeen({ "@path": "/fives" }))).toEqual([]);
  });

  test("refuses two marks of one name, since words could not point at one", () => {
    expect(
      checked({
        markers: [
          { label: "Median", amount: 16490 },
          { label: "Median", amount: 16620 },
        ],
        spread: { label: "Median", low: 15346, high: 18102 },
      }),
    ).toEqual([
      'The Histogram "trials" has more than one marker or band named "Median": give each a name of its own.',
    ]);
  });

  test("refuses a fixed band that runs backwards", () => {
    expect(
      checked({ spread: { label: "Middle 80%", low: 18102, high: 15346 } }),
    ).toEqual([
      'The Histogram "trials" has its band "Middle 80%" running from 18,102 down to 15,346: give its low end first.',
    ]);
  });

  test("refuses a fixed mark off the bins, where it could not be drawn, saying which way to move them, but leaves a worked-out one to the view", () => {
    expect(
      checked({
        markers: [{ label: "Median", amount: 25000 }],
        spread: { label: "Middle 80%", low: 12000, high: 18102 },
      }),
    ).toEqual([
      'The Histogram "trials" marks "Median" at 25,000, off its bins, which run from 12,500 to 21,000: widen the bins or add bins, or start them higher.',
      'The Histogram "trials" marks "Middle 80%, low end" at 12,000, off its bins, which run from 12,500 to 21,000: start the bins lower, and widen them or add bins to keep their top.',
    ]);
    expect(
      checked({
        markers: [
          {
            label: "Median",
            amount: { "@call": "add", args: { amounts: [25000, 1] } },
          },
        ],
      }),
    ).toEqual([]);
  });

  test("leaves a mark a hair past an end of the bins, as floating point works it out, on them", () => {
    expect(
      checked({
        firstBinStart: 0,
        binWidth: 100,
        bins: 3,
        values: [150],
        markers: [{ label: "Highest", amount: 0.1 * 3 * 1000 }],
        spread: undefined,
      }),
    ).toEqual([]);
  });

  /** Design 9's growth draws: 1,000 of them in bins of 2.5 points from −5%. */
  const growth = {
    firstBinStart: -5,
    binWidth: 2.5,
    bins: 6,
    values: [1.5],
    markers: [],
    spread: undefined,
  };

  test("refuses bin edges its decimals cannot write exactly, which would name its bins and their words wrong, saying how many decimals they need", () => {
    expect(
      checked({ ...growth, shownAs: { decimals: 0, percent: true } }),
    ).toEqual([
      'The Histogram "trials" has a bin edge at −2.5%, which it writes as −2% with 0 decimals, so its bins and the words about them would be wrong: write its figures with 1 decimal, or choose bins that start and step on whole figures.',
    ]);
    expect(checked({ firstBinStart: 12512.5 })).toEqual([
      'The Histogram "trials" has a bin edge at 12,512.5, which it writes as 12,513 with 0 decimals, so its bins and the words about them would be wrong: write its figures with 1 decimal, or choose bins that start and step on whole figures.',
    ]);
    expect(
      checked({
        firstBinStart: 0,
        binWidth: 0.125,
        bins: 4,
        values: [0.2],
        markers: [],
        spread: undefined,
        shownAs: { decimals: 2, percent: false },
      }),
    ).toEqual([
      'The Histogram "trials" has a bin edge at 0.125, which it writes as 0.13 with 2 decimals, so its bins and the words about them would be wrong: write its figures with 3 decimals, or choose bins that start and step on figures of 2 decimals.',
    ]);
  });

  test("passes edges its decimals write exactly, floating point's hair aside: 2.5-point bins at 1 decimal, and bins a tenth wide", () => {
    expect(
      checked({ ...growth, shownAs: { decimals: 1, percent: true } }),
    ).toEqual([]);
    expect(
      checked({
        firstBinStart: 0,
        binWidth: 0.1,
        bins: 20,
        values: [0.3],
        markers: [],
        spread: undefined,
        shownAs: { decimals: 1, percent: false },
      }),
    ).toEqual([]);
  });

  test("refuses bins too narrow beside their figures for their edges to be written apart", () => {
    expect(checked({ firstBinStart: 1e15, binWidth: 0.01 })).toEqual([
      'The Histogram "trials" has more than one bin edge written 1,000,000,000,000,000, so words could not point at one bin: write its figures with more decimals, or widen the bins.',
    ]);
  });

  test("refuses a fixed value off the bins, which would pile into an end bin under a scale chosen wrong, but leaves a worked-out one to fall there", () => {
    const townFair = {
      firstBinStart: 0,
      binWidth: 50,
      bins: 17,
      markers: [],
      spread: undefined,
    };

    expect(
      checked({ ...townFair, values: [15060, 16620, 18440, 17140, 200] }),
    ).toEqual([
      'The Histogram "trials" has 4 fixed values off its bins, which run from 0 to 850: 15,060, 16,620, 18,440 and more. Widen the bins or add bins, or start them higher; only a value worked out from amounts the Student changes may fall off the bins.',
    ]);
    expect(checked({ ...townFair, values: [-20, 200] })).toEqual([
      'The Histogram "trials" has a fixed value off its bins, which run from 0 to 850: −20. Start the bins lower, and widen them or add bins to keep their top; only a value worked out from amounts the Student changes may fall off the bins.',
    ]);
    expect(
      checked({
        ...townFair,
        values: [200, { "@call": "subtract", args: { amounts: [0, 900] } }],
      }),
    ).toEqual([]);
  });

  test("refuses a mark named as a bin is, or as words point at an end of its band, since words about it would light two things", () => {
    expect(
      checked({
        markers: [
          { label: "16,500 to 17,000", amount: 16620 },
          { label: "Middle half, low end", amount: 15346 },
        ],
        spread: { label: "Middle half", low: 15346, high: 18102 },
      }),
    ).toEqual([
      'The Histogram "trials" has a marker or band named "16,500 to 17,000", as one of its bins is named: words about it would light both, so name it for what it marks, such as Median.',
      'The Histogram "trials" has a marker named "Middle half, low end", which is how words point at an end of its band: give the marker a name of its own.',
    ]);
  });

  test("refuses two marks whose names words read as one, whatever their capitals", () => {
    expect(
      checked({
        markers: [
          { label: "Median", amount: 16490 },
          { label: "median", amount: 16620 },
        ],
      }),
    ).toEqual([
      'The Histogram "trials" has more than one marker or band named "Median": give each a name of its own.',
    ]);
  });

  test("refuses a mark whose name has a closing bracket, which words cannot point past", () => {
    expect(
      checked({
        spread: {
          label: "Middle half (interquartile range)",
          low: 15346,
          high: 18102,
        },
      }),
    ).toEqual([
      'The Histogram "trials" has a marker or band named "Middle half (interquartile range)", and words cannot point at a name with a ")" in it: name it without brackets, such as Middle half, interquartile range.',
    ]);
  });
});

test("the sample passes the Widget check, with its year off the bins: counting it in the first bin is the browser's to show", () => {
  const widget = sampleWidget(histogramSample);
  const { failed, built } = checkReply(replyBuilding(widget));

  expect(failed).toBeUndefined();
  expect(built).toEqual([
    { surfaceId: "W1", messages: widget, amounts: opening },
  ]);
});

test("a histogram whose markers share a name fails the Widget check, and the reason names it", () => {
  const twice = sampleWith((histogram) => {
    histogram.markers[1].label = "Base case";
  });

  expect(checkReply(replyBuilding(twice)).failed).toBe(
    'The Histogram "trials" has more than one marker or band named "Base case": give each a name of its own.',
  );
});

test("a histogram asked to draw a curve over its bins fails the Widget check, and the reason names the curve", () => {
  const curved = sampleWith((histogram) => {
    Object.assign(histogram, { curve: true });
  });

  expect(checkReply(replyBuilding(curved)).failed).toMatch(
    /'Histogram' \(trials\): .*'curve'/,
  );
});

/** Sliders for so many amounts the Student can change, after the sample's two. */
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

/** The sample Widget with so many more sliders. */
const withMore = (count: number) =>
  sampleWidget({
    ...histogramSample,
    components: [
      {
        ...histogramSample.components[0],
        children: [
          "trials",
          "guess",
          "stray",
          ...sliders(count).map(({ id }) => id),
        ],
      },
      ...histogramSample.components.slice(1),
      ...sliders(count),
    ],
    startsAt: {
      ...histogramSample.startsAt,
      ...Object.fromEntries(sliders(count).map(({ id }) => [id, 5])),
    },
  });

test("a Histogram's rows count towards the Widget pane: it and five sliders fill it, and a sixth is too many", () => {
  expect(checkReply(replyBuilding(withMore(3))).failed).toBeUndefined();
  expect(checkReply(replyBuilding(withMore(4))).failed).toBe(
    "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
  );
});
