import { describe, expect, test } from "vitest";
import { BellCurveApi } from "@/widgets/blocks/bell-curve/api";
import { bellCurveSample } from "@/widgets/blocks/bell-curve/sample";
import {
  type CurveAmounts,
  drawCurve,
  type End,
  endsOf,
  placeOf,
} from "@/widgets/blocks/bell-curve/view";
import { rowsTakenBy, sampleWidget } from "@/widgets/building-blocks";
import { checkReply } from "@/widgets/widget-reply";

// The figures come from Statistics for Finance's Lesson 16, "How far luck
// alone strays": a coin-toss market's share of up days, centred on 50% with a
// standard error of 5 at 100 days, and luck's range, 40% to 60%, shaded.
// Lesson 14's curve of next year's profit, centred on 10,500 with a spread of
// 5,000 and shaded below a loss, gives amounts below zero; Lesson 10's
// hot chocolates, shaded below the 11 cups prepared, an open end.

/**
 * One of the sample's curves, as its properties: what the schema reads.
 * Luck's range, or the curve whose finance rules refuse their amounts.
 */
function sampleCurve(id: "luck" | "refused" = "luck") {
  const piece = bellCurveSample.components.find(
    (component) => component.id === id,
  );
  const {
    id: _id,
    component: _component,
    ...curve
  } = structuredClone(piece ?? {});
  return curve as Record<string, unknown> & {
    shade: Record<string, unknown>;
    markers: Record<string, unknown>[];
  };
}

const reads = (curve: unknown) => BellCurveApi.schema.safeParse(curve);

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its curve changed. */
function sampleWith(change: (curve: ReturnType<typeof sampleCurve>) => void) {
  const components = structuredClone(bellCurveSample.components);
  const curve = components.find(({ id }) => id === "luck");
  if (curve) change(curve as ReturnType<typeof sampleCurve>);
  return sampleWidget({ ...bellCurveSample, components });
}

/** Luck's range at 100 days, with figures fixed where the sample works them out. */
const luck = {
  label: "Share of up days a coin-toss market would give",
  mean: 50,
  spread: 5,
  lowest: 35,
  highest: 65,
  shownAs: { decimals: 1, percent: true },
  shade: {
    from: 40,
    to: 60,
    share: { label: "Luck's range", amount: 95.45 },
    rest: { label: "Beyond luck's range", amount: 4.55 },
    decimals: 2,
  },
  markers: [{ label: "Up days seen", amount: 56, tone: "green" }],
};

describe("the schema", () => {
  test("takes the sample's curve: worked-out ends, a fixed share, a worked-out rest, a long name and three markers", () => {
    expect(reads(sampleCurve()).success).toBe(true);
  });

  test("takes the sample's second curve, whose finance rules refuse an end, the share and a marker, its shading open to the right", () => {
    expect(reads(sampleCurve("refused")).success).toBe(true);
  });

  test("takes a curve alone, with no shading and no markers, as Lesson 8's one day's sales is drawn", () => {
    const { shade: _shade, markers: _markers, ...alone } = luck;

    expect(reads(alone).success).toBe(true);
  });

  test.each([
    ["only a from", { from: 40 }],
    ["only a to", { to: 60 }],
  ])("takes a shading with %s, open at its other end", (_, ends) => {
    const { from: _from, to: _to, ...shade } = luck.shade;

    expect(reads({ ...luck, shade: { ...shade, ...ends } }).success).toBe(true);
  });

  const { label: _label, ...unnamed } = luck;
  const { share: _share, ...unshared } = luck.shade;
  const marker = (label: string) => ({ label, amount: 50 });

  test.each<[string, unknown]>([
    ["a curve with no label", unnamed],
    ["a label of spaces alone", { ...luck, label: "  " }],
    ["a curve with no spread", { ...luck, spread: undefined }],
    ["a scale end that is not a plain number", { ...luck, lowest: "35" }],
    ["a shading with no share", { ...luck, shade: unshared }],
    [
      "a share with an empty name",
      { ...luck, shade: { ...luck.shade, share: { label: "", amount: 1 } } },
    ],
    [
      "shares written with five places",
      { ...luck, shade: { ...luck.shade, decimals: 5 } },
    ],
    [
      "shares written with half a place",
      { ...luck, shade: { ...luck.shade, decimals: 1.5 } },
    ],
    [
      "a shading that shades outside its ends, which would be a second job",
      { ...luck, shade: { ...luck.shade, outside: true } },
    ],
    [
      "a fourth marker",
      {
        ...luck,
        markers: ["One", "Two", "Three", "Four"].map(marker),
      },
    ],
    [
      "a marker in a tone not of the five",
      { ...luck, markers: [{ ...marker("Seen"), tone: "teal" }] },
    ],
    [
      "a scale that does not say whether it is a percent",
      { ...luck, shownAs: { decimals: 1 } },
    ],
    ["a property curves do not have", { ...luck, title: "Luck" }],
  ])("refuses %s", (_, curve) => {
    expect(reads(curve).success).toBe(false);
  });
});

test.each([0, 1, 3])(
  "a BellCurve with %i markers takes four rows of the Widget pane",
  (count) => {
    const curve = {
      ...luck,
      markers: ["One", "Two", "Three"].slice(0, count).map((label) => ({
        label,
        amount: 50,
      })),
    };

    expect(rowsTakenBy("BellCurve", curve)).toBe(4);
  },
);

describe("the check", () => {
  const checked = (change: Record<string, unknown>) =>
    BellCurveApi.check(
      "luck",
      BellCurveApi.schema.parse({ ...luck, ...change }),
    );
  const shaded = (change: Record<string, unknown>) =>
    checked({ shade: { ...luck.shade, ...change } });

  test("passes luck's range at 100 days, and the sample's curves", () => {
    expect(checked({})).toEqual([]);
    for (const id of ["luck", "refused"] as const) {
      expect(
        BellCurveApi.check(id, BellCurveApi.schema.parse(sampleCurve(id))),
      ).toEqual([]);
    }
  });

  test.each([
    [65, 35],
    [50, 50],
  ])(
    "refuses a scale from %i to %i, saying which end to make smaller",
    (lowest, highest) => {
      expect(checked({ lowest, highest })).toEqual([
        `The BellCurve "luck" has a scale from ${lowest} to ${highest}: make lowest smaller than highest.`,
      ]);
    },
  );

  test.each([0, -5])(
    "refuses a fixed spread of %i, which would never draw a curve",
    (spread) => {
      expect(checked({ spread })).toEqual([
        `The BellCurve "luck" has a fixed spread of ${spread}, so it never draws its curve: give it a spread above zero.`,
      ]);
    },
  );

  test("passes a spread the Student can take to zero: the curve then says why it is not drawn", () => {
    expect(checked({ spread: { "@path": "/standardError" } })).toEqual([]);
  });

  test.each<[string, Record<string, number>]>([
    [
      "Lesson 11's intercept, its mean and spread in points on a scale written as printed fractions",
      { mean: 0.712, spread: 0.519, lowest: -0.015, highest: 0.03 },
    ],
    ["a spread of 10,000 on a scale from 35 to 65", { spread: 10_000 }],
  ])(
    "refuses a fixed spread wider than its whole scale, which would draw a flat line under a box of shading: %s",
    (_, curve) => {
      const { spread, lowest = 35, highest = 65 } = curve;

      expect(checked({ ...curve, shade: undefined })).toEqual([
        `The BellCurve "luck" has a fixed spread of ${spread}, wider than its whole scale of ${lowest} to ${highest}, so it draws a flat line: write the scale and the spread in the same units, or widen the scale.`,
      ]);
    },
  );

  test("passes a fixed spread as wide as its scale, which still bends", () => {
    expect(checked({ spread: 30 })).toEqual([]);
  });

  test("refuses a fixed curve wholly off its scale, and passes one whose tail reaches onto it", () => {
    expect(checked({ mean: 90 })).toEqual([
      'The BellCurve "luck" has its curve, around 90, wholly off its scale of 35 to 65: move the scale to take in the curve.',
    ]);
    expect(checked({ mean: 80 })).toEqual([]);
  });

  test("refuses a shading with no from and no to, which would shade the whole curve", () => {
    const { from: _from, to: _to, ...endless } = luck.shade;

    expect(checked({ shade: endless })).toEqual([
      'The BellCurve "luck" shades the whole curve: give its shade a from, a to, or both.',
    ]);
  });

  test("refuses fixed ends out of order or the same, naming both", () => {
    expect(shaded({ from: 60, to: 40 })).toEqual([
      'The BellCurve "luck" shades from 60 to 40: give from the smaller amount.',
    ]);
    expect(shaded({ from: 50, to: 50 })).toEqual([
      'The BellCurve "luck" shades from 50 to 50: give from the smaller amount.',
    ]);
  });

  test("refuses a fixed shading that lies wholly off the scale, at either end, but passes one the scale clips at one end", () => {
    const offScale =
      'The BellCurve "luck" shades only what lies off its scale of 35 to 65: move the shading or the scale.';

    expect(shaded({ from: undefined, to: 30 })).toEqual([offScale]);
    expect(shaded({ from: 65, to: undefined })).toEqual([offScale]);
    expect(shaded({ from: 30, to: 60 })).toEqual([]);
    expect(shaded({ from: 40, to: undefined })).toEqual([]);
  });

  test.each<[string, Record<string, unknown>, string, string]>([
    ["ends past both ends of the scale", { from: 30, to: 70 }, "30", "70"],
    ["percentiles written as its ends", { from: 2.5, to: 97.5 }, "2.5", "97.5"],
    [
      "an open start and an end past the scale",
      { from: undefined, to: 65 },
      "the far left",
      "65",
    ],
    [
      "a start at the scale's end and an open end",
      { from: 35, to: undefined },
      "35",
      "the far right",
    ],
  ])(
    "refuses fixed ends that shade the whole curve, as a shading with no ends would: %s",
    (_, ends, from, to) => {
      expect(shaded(ends)).toEqual([
        `The BellCurve "luck" shades the whole curve: its shading runs from ${from} to ${to}, taking in all of its scale of 35 to 65. Give it an end on the scale, in the scale's units.`,
      ]);
    },
  );

  test("passes ends the Student moves, whatever order they reach: the view draws no shading while they cross, and clips them to the scale", () => {
    expect(shaded({ from: { "@path": "/from" }, to: 40 })).toEqual([]);
    expect(shaded({ from: { "@path": "/from" }, to: 70 })).toEqual([]);
  });

  test("refuses a fixed share or rest outside 0 to 100, naming it", () => {
    expect(
      shaded({
        share: { label: "Luck's range", amount: 120 },
        rest: { label: "Beyond luck's range", amount: -20 },
      }),
    ).toEqual([
      'The BellCurve "luck" has its share "Luck\'s range" at 120: a share of the curve is from 0 to 100, in points.',
      'The BellCurve "luck" has its share "Beyond luck\'s range" at -20: a share of the curve is from 0 to 100, in points.',
    ]);
  });

  test.each([
    ["written as fractions of one", 0.9545, 0.0455, "1"],
    ["that cannot both be right", 95.45, 95.45, "190.9"],
    ["a place out", 95.45, 4.5, "99.95"],
  ])(
    "refuses a fixed share and rest %s, which do not add to 100",
    (_, share, rest, sum) => {
      expect(
        shaded({
          share: { label: "Luck's range", amount: share },
          rest: { label: "Beyond luck's range", amount: rest },
        }),
      ).toEqual([
        `The BellCurve "luck" has its share "Luck's range" at ${share} and the rest "Beyond luck's range" at ${rest}, which add to ${sum}, not 100: give each in points, the rest worked out as 100 less the share with subtract.`,
      ]);
    },
  );

  test.each([
    ["written to two places", 68.27, 31.73, 2],
    ["each rounded up to whole points, from 68.5 and 31.5", 69, 32, 0],
  ])(
    "passes a fixed share and rest %s that add to 100 within the last place",
    (_, share, rest, decimals) => {
      expect(
        shaded({
          share: { label: "Luck's range", amount: share },
          rest: { label: "Beyond luck's range", amount: rest },
          decimals,
        }),
      ).toEqual([]);
    },
  );

  test("passes a fixed share with the rest worked out from it, as the sample has them", () => {
    expect(
      shaded({
        rest: {
          label: "Beyond luck's range",
          amount: { "@call": "subtract", args: { amounts: [100, 95.45] } },
        },
      }),
    ).toEqual([]);
  });

  test("refuses a marker in the shading's royal, where it vanishes, or in the rest's rust, where it reads as the rest; each is fine where the curve has no such part", () => {
    const markers = [
      { label: "Expected hot chocolates", amount: 50, tone: "royal" },
      { label: "Below here is a loss", amount: 45, tone: "rust" },
    ];

    expect(checked({ markers })).toEqual([
      'The BellCurve "luck" has its marker "Expected hot chocolates" in royal, the colour of its shading, where it cannot be seen: give the marker another tone.',
      'The BellCurve "luck" has its marker "Below here is a loss" in rust, the colour of the rest outside its shading, so it reads as part of it: give the marker another tone.',
    ]);
    const { rest: _rest, ...noRest } = luck.shade;
    expect(checked({ markers: markers.slice(1), shade: noRest })).toEqual([]);
    expect(checked({ markers, shade: undefined })).toEqual([]);
  });

  test("refuses two figures that words would point at as one, however they are capitalised or spaced, once each", () => {
    expect(
      checked({
        shade: {
          ...luck.shade,
          rest: { label: "up days  seen", amount: 4.55 },
        },
        markers: [
          { label: "Up days seen", amount: 56 },
          { label: "Luck's range", amount: 40 },
          { label: "UP DAYS SEEN", amount: 60 },
        ],
      }),
    ).toEqual([
      'The BellCurve "luck" names more than one figure "up days  seen": give each figure a name of its own.',
      'The BellCurve "luck" names more than one figure "Luck\'s range": give each figure a name of its own.',
    ]);
  });

  test("refuses a name with a closing bracket, which words cannot point past", () => {
    expect(
      shaded({ share: { label: "Luck's range (about 95%)", amount: 95.45 } }),
    ).toEqual([
      'The BellCurve "luck" names a figure "Luck\'s range (about 95%)", with a ")" that words cannot point past: name it without one.',
    ]);
  });
});

describe("in a reply", () => {
  test("the sample passes the Widget check with the amounts the Student starts with", () => {
    const widget = sampleWidget(bellCurveSample);
    const { failed, built } = checkReply(replyBuilding(widget));

    expect(failed).toBeUndefined();
    expect(built).toEqual([
      {
        surfaceId: "W1",
        messages: widget,
        amounts: { standardError: 5, upDays: 56 },
      },
    ]);
  });

  test("a curve with a fixed spread of zero fails the Widget check, and the reason says what to change", () => {
    const flat = sampleWith((curve) => {
      curve.spread = 0;
    });

    expect(checkReply(replyBuilding(flat)).failed).toBe(
      'The BellCurve "luck" has a fixed spread of 0, so it never draws its curve: give it a spread above zero.',
    );
  });

  test("a fixed curve far wider than its scale fails the Widget check, and the reason says what to change", () => {
    const flat = sampleWith((curve) => {
      curve.spread = 10_000;
    });

    expect(checkReply(replyBuilding(flat)).failed).toBe(
      'The BellCurve "luck" has a fixed spread of 10000, wider than its whole scale of 35 to 65, so it draws a flat line: write the scale and the spread in the same units, or widen the scale.',
    );
  });

  /** A Widget with the curve and so many sliders. */
  const curveWith = (count: number) =>
    sampleWidget({
      ...bellCurveSample,
      components: [
        {
          id: "root",
          component: "Widget",
          title: "Luck",
          children: [
            "luck",
            ...Array.from({ length: count }, (_, at) => `amount${at}`),
          ],
        },
        { id: "luck", component: "BellCurve", ...luck },
        ...Array.from({ length: count }, (_, at) => ({
          id: `amount${at}`,
          component: "AmountSlider",
          label: `Amount ${at}`,
          value: { "@path": `/amount${at}` },
          min: 0,
          max: 10,
          step: 1,
        })),
      ],
      startsAt: Object.fromEntries(
        Array.from({ length: count }, (_, at) => [`amount${at}`, 5]),
      ),
    });

  test("its four rows count towards the Widget pane: the curve and seven sliders are too many", () => {
    expect(checkReply(replyBuilding(curveWith(6))).failed).toBeUndefined();
    expect(checkReply(replyBuilding(curveWith(7))).failed).toBe(
      "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
    );
  });
});

test.each<[number, number | "left" | "right"]>([
  [35, 0],
  [50, 500],
  [65, 1000],
  [34.9, "left"],
  [75, "right"],
])("on a scale from 35 to 65, %d is placed at %s", (value, place) => {
  expect(placeOf(value, { lowest: 35, highest: 65 })).toEqual(place);
});

/** The points a path passes through, in the plot's units. */
const pointsOf = (path = "") =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [
    Number(x),
    Number(y),
  ]);
const acrossOf = (path?: string) => pointsOf(path).map(([x]) => x);
const heightsOf = (path?: string) => pointsOf(path).map(([, y]) => y);

describe("drawing the curve", () => {
  const luckDrawn: CurveAmounts = {
    lowest: 35,
    highest: 65,
    mean: 50,
    spread: 5,
    shade: { from: 40, to: 60, rest: true },
  };

  test("draws luck's range at 100 days: the curve across the scale, peaking at its mean, shaded from 40% to 60% with the rest either side", () => {
    const drawn = drawCurve(luckDrawn);

    expect(drawn.why).toBeUndefined();
    expect(Math.min(...acrossOf(drawn.line))).toBe(0);
    expect(Math.max(...acrossOf(drawn.line))).toBe(1000);
    expect(drawn.middle).toEqual({ x: 500, y: 6 });
    expect(Math.min(...heightsOf(drawn.line))).toBe(6);
    expect(Math.min(...acrossOf(drawn.shaded))).toBe(166.7);
    expect(Math.max(...acrossOf(drawn.shaded))).toBe(833.3);
    expect(drawn.edges.map(({ x }) => x)).toEqual([166.7, 833.3]);
    expect(
      drawn.rest.map((part) => [
        Math.min(...acrossOf(part)),
        Math.max(...acrossOf(part)),
      ]),
    ).toEqual([
      [0, 166.7],
      [833.3, 1000],
    ]);
  });

  test("clips the shading to the scale: luck's range at a standard error of 10 runs past both ends, so the whole curve is shaded and no edge or rest is drawn", () => {
    const drawn = drawCurve({
      ...luckDrawn,
      spread: 10,
      shade: { from: 30, to: 70, rest: true },
    });

    expect(Math.min(...acrossOf(drawn.shaded))).toBe(0);
    expect(Math.max(...acrossOf(drawn.shaded))).toBe(1000);
    expect(drawn.edges).toEqual([]);
    expect(drawn.rest).toEqual([]);
  });

  test("shades from the far left when from is open, as Lesson 10 shades the chance the 11 cups prepared are enough", () => {
    const drawn = drawCurve({
      lowest: 0,
      highest: 20,
      mean: 8.55,
      spread: 1.62,
      shade: { from: "open", to: 11, rest: true },
    });

    expect(Math.min(...acrossOf(drawn.shaded))).toBe(0);
    expect(Math.max(...acrossOf(drawn.shaded))).toBe(550);
    expect(drawn.edges.map(({ x }) => x)).toEqual([550]);
    expect(drawn.rest.map((part) => Math.min(...acrossOf(part)))).toEqual([
      550,
    ]);
  });

  test("draws amounts below zero, as Lesson 14 shades the chance of a loss on a scale from −10,000", () => {
    const drawn = drawCurve({
      lowest: -10_000,
      highest: 31_000,
      mean: 10_500,
      spread: 5_000,
      shade: { from: "open", to: 0, rest: false },
    });

    expect(drawn.why).toBeUndefined();
    expect(drawn.middle?.x).toBe(500);
    expect(Math.max(...acrossOf(drawn.shaded))).toBe(243.9);
    expect(drawn.rest).toEqual([]);
    expect(placeOf(-5_000, { lowest: -10_000, highest: 31_000 })).toBeCloseTo(
      121.95,
    );
  });

  test.each([0, -2])(
    "draws no curve with a spread of %i, where every value would be the same, and says why",
    (spread) => {
      const drawn = drawCurve({ ...luckDrawn, spread });

      expect(drawn).toEqual({
        why: "No curve: its spread is zero or less, so it has no width to draw.",
        edges: [],
        rest: [],
      });
    },
  );

  test.each([
    ["mean", { mean: undefined }],
    ["spread", { spread: undefined }],
  ])(
    "draws no curve where a finance rule refused the %s, and says so",
    (amount, refused) => {
      expect(drawCurve({ ...luckDrawn, ...refused }).why).toBe(
        `No curve: its finance rule refused the ${amount}.`,
      );
    },
  );

  test.each<
    [string, Record<string, unknown>, Record<string, unknown>, End, End]
  >([
    ["two worked-out ends", { from: 40, to: 60 }, { from: 40, to: 60 }, 40, 60],
    [
      "an end left out, which runs to the scale's end",
      { from: { "@path": "/from" } },
      { from: 40 },
      40,
      "open",
    ],
    [
      "an end whose finance rule refused, which reaches the view as nothing, as one left out does",
      { from: { "@call": "presentValue" }, to: 60 },
      { to: 60 },
      "refused",
      60,
    ],
    [
      "an end the model wrote but which came to no figure",
      { from: 40, to: { "@call": "presentValue" } },
      { from: 40, to: Number.NaN },
      40,
      "refused",
    ],
  ])(
    "reads the shading's ends from what the model wrote and what they came to: %s",
    (_, wrote, cameTo, from, to) => {
      expect(endsOf(wrote, cameTo)).toEqual({ from, to });
    },
  );

  test("reads both ends as open where nothing of the shading was written", () => {
    expect(endsOf(undefined, {})).toEqual({ from: "open", to: "open" });
  });

  test("draws the curve but no shading where a finance rule refused an end, since it cannot tell where the shading lies", () => {
    const drawn = drawCurve({
      ...luckDrawn,
      shade: { from: "refused", to: 60, rest: true },
    });

    expect(drawn.line).toBeDefined();
    expect(drawn.shaded).toBeUndefined();
    expect(drawn.rest).toEqual([]);
  });

  test("draws no shading while ends the Student moves cross, and the rest is then the whole curve", () => {
    const drawn = drawCurve({
      ...luckDrawn,
      shade: { from: 60, to: 40, rest: true },
    });

    expect(drawn.shaded).toBeUndefined();
    expect(drawn.rest).toHaveLength(1);
    expect(Math.min(...acrossOf(drawn.rest[0]))).toBe(0);
    expect(Math.max(...acrossOf(drawn.rest[0]))).toBe(1000);
  });

  test("keeps the peak of a curve far narrower than its scale, as the long-run average at 93 years becomes a spike", () => {
    const drawn = drawCurve({
      lowest: -40,
      highest: 70,
      mean: 11.64,
      spread: 0.05,
    });

    expect(Math.min(...heightsOf(drawn.line))).toBe(6);
  });

  test("draws the tail of a curve whose mean lies off the scale, with no middle and no peak", () => {
    const drawn = drawCurve({ ...luckDrawn, mean: 75 });

    expect(drawn.middle).toBeUndefined();
    expect(Math.min(...heightsOf(drawn.line))).toBeGreaterThan(6);
  });

  test.each([
    [65, 35],
    [50, 50],
  ])(
    "draws no curve on a scale from %i to %i, which the check refuses",
    (lowest, highest) => {
      expect(drawCurve({ ...luckDrawn, lowest, highest }).why).toBe(
        "No curve: its scale does not run from left to right.",
      );
    },
  );
});
