import { describe, expect, test } from "vitest";
import {
  acrossNeeds,
  emWidth,
  PaymentTimelineApi,
  yearLines,
  yearWritten,
} from "@/widgets/blocks/payment-timeline/api";
import { paymentTimelineSample } from "@/widgets/blocks/payment-timeline/sample";
import { laidOut } from "@/widgets/blocks/payment-timeline/view";
import { sampleWidget } from "@/widgets/building-blocks";
import { runFinanceRule } from "@/widgets/finance-rules";
import { checkReply } from "@/widgets/widget-reply";

// The sample is Fundamentals of Finance Lesson 8's W1 as it goes on forever:
// the catering client's 1,000 a year at 10%, ten payments worth 909.09 down
// to 385.54 today, then a mark for every payment after year 10, worth 10,000
// at year 10 and 3,855.43 today, 10,000.00 today in all. It adds two of its
// own: this year's payment, paid already and not counted, and a van Maya buys
// for 500 a year before today, whose value today presentValue refuses. Lesson
// 7's W3 gives the figures for a year the Student moves: 1,000 today, in year
// 5 and in year 10, at 8%, worth 1,000, 680.58 and 463.19 today.

/** The sample's time line, as its properties: what the schema reads. */
function sampleTimeline() {
  const piece = paymentTimelineSample.components.find(
    ({ component }) => component === "PaymentTimeline",
  );
  const {
    id: _id,
    component: _component,
    ...timeline
  } = structuredClone(piece ?? {});
  return timeline as Record<string, unknown> & {
    payments: Record<string, unknown>[];
    total: Record<string, unknown>;
  };
}

const reads = (timeline: unknown) =>
  PaymentTimelineApi.schema.safeParse(timeline);

const payment = (label: string, year: unknown, amount: unknown, more = {}) => ({
  label,
  year,
  amount,
  ...more,
});

/** A time line with these payments and nothing else changed. */
const withPayments = (...payments: unknown[]) => ({
  ...sampleTimeline(),
  payments,
});

/** Payments of so much at the end of each of so many years, named by their years. */
const yearly = (count: number, amount: unknown, more = {}) =>
  Array.from({ length: count }, (_, at) =>
    payment(`Year ${at + 1}`, at + 1, amount, more),
  );

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its time line changed. */
function sampleWith(
  change: (timeline: ReturnType<typeof sampleTimeline>) => void,
) {
  const components = structuredClone(paymentTimelineSample.components);
  const timeline = components.find(({ id }) => id === "payments");
  if (timeline) change(timeline as ReturnType<typeof sampleTimeline>);
  return sampleWidget({ ...paymentTimelineSample, components });
}

const presentValue = (amount: number, years: number, percent: number) =>
  runFinanceRule("presentValue", [amount, years, percent]);

describe("the schema", () => {
  test("takes the sample's time line: twelve payments and a forever mark, one with no value today, an outlay whose year and price the Student moves, a long name and a refused rule", () => {
    const timeline = sampleTimeline();
    expect(reads(timeline).success).toBe(true);
    expect(timeline.payments).toHaveLength(13);
    expect(timeline.payments.at(-1)?.forever).toBe(true);
    expect(timeline.payments.some((one) => !("worthToday" in one))).toBe(true);
  });

  test("takes a forever mark, a total of values today alone, and its own heading for values today", () => {
    expect(
      reads({
        ...withPayments(
          payment("This year's fee, paid already, not counted", 0, 100),
          payment("Year 1", 1, 105, { worthToday: 95.45 }),
          payment("Year 2 on, forever", 1, 2100, {
            worthToday: 1909.09,
            forever: true,
          }),
        ),
        worthTodayHeading: "In today's prices",
        total: { label: "The whole", worthToday: 2004.54 },
      }).success,
    ).toBe(true);
  });

  /** The sample's time line with its first payment changed. */
  const firstPayment = (change: Record<string, unknown>) => {
    const timeline = sampleTimeline();
    const [first, ...others] = timeline.payments;
    return { ...timeline, payments: [{ ...first, ...change }, ...others] };
  };

  const { title: _title, ...untitled } = sampleTimeline();
  const { year: _year, ...undated } = sampleTimeline().payments[1];

  test.each<[string, unknown]>([
    ["no payments", withPayments()],
    ["fourteen payments", withPayments(...yearly(14, 100))],
    ["a payment with no year", withPayments(undated)],
    ["a payment with an empty name", firstPayment({ label: " " })],
    [
      "a payment named past sixty letters",
      firstPayment({ label: "a".repeat(61) }),
    ],
    [
      "a payment marked as not going on forever",
      firstPayment({ forever: false }),
    ],
    [
      "a payment in a tone, which a time line does not have",
      firstPayment({ tone: "royal" }),
    ],
    ["a time line with no title", untitled],
    [
      "a title past eighty letters",
      { ...sampleTimeline(), title: "a".repeat(81) },
    ],
    [
      "an empty heading for values today",
      { ...sampleTimeline(), worthTodayHeading: "" },
    ],
    [
      "a heading for values today past forty letters, too long for the key",
      { ...sampleTimeline(), worthTodayHeading: "a".repeat(41) },
    ],
    [
      "figures written with five places",
      { ...sampleTimeline(), decimals: { payments: 5, worthToday: 2 } },
    ],
    [
      "figures written with half a place",
      { ...sampleTimeline(), decimals: { payments: 0, worthToday: 1.5 } },
    ],
    ["a scale with no top", { ...sampleTimeline(), highest: 0 }],
    [
      "a scale whose top is below zero",
      { ...sampleTimeline(), highest: -1000 },
    ],
    ["a total with no name", { ...sampleTimeline(), total: { amount: 3000 } }],
    [
      "a property time lines do not have",
      { ...sampleTimeline(), note: "Paid in three parts" },
    ],
  ])("refuses %s", (_, timeline) => {
    expect(reads(timeline).success).toBe(false);
  });
});

describe("the rows of the Widget pane", () => {
  const rowsOf = (timeline: unknown) =>
    PaymentTimelineApi.rows(PaymentTimelineApi.schema.parse(timeline));

  test.each([1, 6, 13])(
    "a PaymentTimeline of %i payments of 100 runs across the pane at the smallest screen, in four rows",
    (count) => {
      expect(rowsOf(withPayments(...yearly(count, 100)))).toBe(4);
    },
  );

  test("the sample runs across it in four rows, its values today guessed as wide as the top of its scale", () => {
    expect(rowsOf(sampleTimeline())).toBe(4);
  });

  test("Lesson 8's twelve growing fees and a forever mark, all worked out, run across it in four rows", () => {
    const worked = { "@call": "add", args: { amounts: [100, 2] } };
    expect(
      rowsOf({
        ...withPayments(
          ...yearly(12, worked, { worthToday: worked }),
          payment("Year 13 on", 12, worked, {
            worthToday: worked,
            forever: true,
          }),
        ),
        decimals: { payments: 2, worthToday: 2 },
        highest: 130,
        total: { label: "The whole, worth today", worthToday: worked },
      }),
    ).toBe(4);
  });

  test("twelve payments of tens of thousands, a forever mark and a total are too wide to run across it: running down, they take six", () => {
    expect(
      rowsOf({
        ...withPayments(
          ...yearly(12, 32953.5, { worthToday: 20446.62 }),
          payment("Year 13 on, forever", 12, 132681.25, {
            worthToday: 65966.03,
            forever: true,
          }),
        ),
        decimals: { payments: 2, worthToday: 2 },
        highest: 33000,
        total: { label: "The whole, worth today", worthToday: 112002.46 },
      }),
    ).toBe(6);
  });
});

describe("the check", () => {
  const checked = (timeline: unknown) =>
    PaymentTimelineApi.check(
      "payments",
      PaymentTimelineApi.schema.parse(timeline),
    );

  test("passes the sample, and twelve payments with a forever mark after them", () => {
    expect(checked(sampleTimeline())).toEqual([]);
    expect(
      checked(
        withPayments(
          ...yearly(12, 100),
          payment("Year 13 on, forever", 12, 2156, { forever: true }),
        ),
      ),
    ).toEqual([]);
  });

  test("refuses two figures words would point at as one name, whatever their capitals and spaces, once each", () => {
    expect(
      checked({
        ...withPayments(
          payment("Year 1", 1, 100),
          payment("Year 1", 2, 100),
          payment(" Year 1 ", 3, 100),
          payment("Last  payment", 4, 100),
          payment("last payment", 5, 100),
          payment("Total", 6, 100),
        ),
        total: { label: "Total", amount: 600 },
      }),
    ).toEqual([
      'The PaymentTimeline "payments" has more than one figure that words would point at as "Year 1": give each payment and the total a label of its own, differing in more than capitals or spaces.',
      'The PaymentTimeline "payments" has more than one figure that words would point at as "Last  payment": give each payment and the total a label of its own, differing in more than capitals or spaces.',
      'The PaymentTimeline "payments" has more than one figure that words would point at as "Total": give each payment and the total a label of its own, differing in more than capitals or spaces.',
    ]);
  });

  test("refuses a label that is another figure's name for its value today, under the heading the time line gives values today", () => {
    expect(
      checked({
        ...withPayments(
          payment("First", 1, 100, { worthToday: 90.91 }),
          payment("First, in today’s prices", 2, 100),
        ),
        worthTodayHeading: "In today's prices",
      }),
    ).toEqual([
      'The PaymentTimeline "payments" has more than one figure that words would point at as "First, In today\'s prices": give each payment and the total a label of its own, differing in more than capitals or spaces.',
    ]);
    expect(
      checked(
        withPayments(
          payment("First", 1, 100),
          payment("First, Worth today", 2, 100),
        ),
      ),
    ).toEqual([]);
  });

  test("refuses thirteen payments besides a forever mark", () => {
    expect(checked(withPayments(...yearly(13, 100)))).toEqual([
      'The PaymentTimeline "payments" has 13 payments besides any forever mark, more than the 12 it can show: show at most 12, and mark the last as going on forever if the rest go on.',
    ]);
  });

  test("refuses a forever mark that is not the last payment, or that comes before a payment's year", () => {
    expect(
      checked(
        withPayments(
          payment("Year 2 on, forever", 1, 1000, { forever: true }),
          payment("Year 1", 1, 100),
        ),
      ),
    ).toEqual([
      'The PaymentTimeline "payments" marks "Year 2 on, forever" as going on forever, but it is not its last payment: only the last payment can go on forever.',
    ]);
    expect(
      checked(
        withPayments(
          payment("Year 1", 1, 100),
          payment("Year 5", 5, 100),
          payment("Year 4 on, forever", 3, 1000, { forever: true }),
        ),
      ),
    ).toEqual([
      'The PaymentTimeline "payments" has its forever payment "Year 4 on, forever" at year 3, before its payment at year 5: put it at or after the last year.',
    ]);
  });

  test("refuses a total with no figure", () => {
    expect(checked({ ...sampleTimeline(), total: { label: "Total" } })).toEqual(
      [
        'The PaymentTimeline "payments" has a total "Total" with no figure: give it the payments added up, their values today added up, or both.',
      ],
    );
  });

  test("passes an outlay today deeper than the most any payment reaches, which hangs below the axis however deep it goes", () => {
    expect(
      checked({
        ...withPayments(
          payment("Kit, bought today", 0, -10000, { worthToday: -10000 }),
          ...yearly(5, 3000),
        ),
        highest: 3000,
      }),
    ).toEqual([]);
  });

  test("refuses a scale whose top is below a payment or a value today fixed on it, but not a forever mark, which is off the scale", () => {
    expect(
      checked({
        ...withPayments(
          payment("The kit, bought today", 0, -1200, { worthToday: -1200 }),
          payment("Year 1", 1, 1000, { worthToday: 1100 }),
          payment("Year 2 on, forever", 1, 25000, { forever: true }),
        ),
        highest: 1000,
      }),
    ).toEqual([
      'The PaymentTimeline "payments" has its highest at 1000, but what "Year 1" is worth today is 1100, above it: set highest to the most any payment or value today reaches.',
    ]);
  });

  test("refuses a top more than ten times every figure fixed on the scale, which leaves the bars too short to see, but not where a figure is worked out", () => {
    const small = withPayments(...yearly(3, 30, { worthToday: 27.27 }));
    expect(checked({ ...small, highest: 1000000 })).toEqual([
      'The PaymentTimeline "payments" has its highest at 1000000, more than 10 times its largest payment or value today, 30, so its bars would be too short to see: set highest to the most any payment or value today reaches.',
    ]);
    expect(checked({ ...small, highest: 300 })).toEqual([]);
    expect(
      checked({
        ...withPayments(
          ...yearly(3, { "@path": "/payment" }, { worthToday: 27.27 }),
        ),
        highest: 1000000,
      }),
    ).toEqual([]);
  });
});

test("the sample passes the Widget check, refused rule and all: refusing is the browser's to show", () => {
  const widget = sampleWidget(paymentTimelineSample);
  const { failed, built } = checkReply(replyBuilding(widget));

  expect(failed).toBeUndefined();
  expect(built).toEqual([
    { surfaceId: "W1", messages: widget, amounts: { van: 500, vanYear: -1 } },
  ]);
});

test("a time line with a payment named as its total fails the Widget check, and the reason names it", () => {
  const twice = sampleWith((timeline) => {
    timeline.payments[3].label = "every payment from year 1";
  });

  expect(checkReply(replyBuilding(twice)).failed).toBe(
    [
      'The PaymentTimeline "payments" has more than one figure that words would point at as "every payment from year 1": give each payment and the total a label of its own, differing in more than capitals or spaces.',
      'The PaymentTimeline "payments" has more than one figure that words would point at as "every payment from year 1, Worth today": give each payment and the total a label of its own, differing in more than capitals or spaces.',
    ].join("\n"),
  );
});

test("a time line that reads a year no slider changes fails the Widget check", () => {
  const unbound = sampleWith((timeline) => {
    timeline.payments[3].year = { "@path": "/finalYear" };
  });

  expect(checkReply(replyBuilding(unbound)).failed).toContain(
    'The PaymentTimeline "payments" reads /finalYear, which is not on screen',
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

/** A Widget with a time line of these properties, and so many sliders. */
const timelineWith = (count: number, timeline: Record<string, unknown>) =>
  sampleWidget({
    ...paymentTimelineSample,
    components: [
      {
        id: "root",
        component: "Widget",
        title: "Payments",
        children: ["payments", ...sliders(count).map(({ id }) => id)],
      },
      { id: "payments", component: "PaymentTimeline", ...timeline },
      ...sliders(count),
    ],
    startsAt: Object.fromEntries(sliders(count).map(({ id }) => [id, 5])),
  });

test("a PaymentTimeline's four rows count towards the Widget pane: with seven sliders it is too big", () => {
  const two = {
    ...withPayments(
      payment("First payment", 0, 1000, { worthToday: 1000 }),
      payment("Second payment", 5, 1000, { worthToday: 680.58 }),
    ),
    total: undefined,
  };
  expect(checkReply(replyBuilding(timelineWith(6, two))).failed).toBe(
    undefined,
  );
  expect(checkReply(replyBuilding(timelineWith(7, two))).failed).toBe(
    "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
  );
});

test("a time line too wide to run across the pane takes more rows of it: with six sliders it is too big", () => {
  const wide = {
    ...withPayments(...yearly(12, 32953.5, { worthToday: 20446.62 })),
    decimals: { payments: 2, worthToday: 2 },
    highest: 33000,
    total: { label: "The whole, worth today", worthToday: 112002.46 },
  };
  expect(checkReply(replyBuilding(timelineWith(5, wide))).failed).toBe(
    undefined,
  );
  expect(checkReply(replyBuilding(timelineWith(6, wide))).failed).toBe(
    "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
  );
});

describe("where each payment sits", () => {
  /** Lesson 7's payments as the browser resolves them, at a rate and a last year, with a deposit before today. */
  const resolved = (rate: number, lastYear: number) => [
    {
      label: "Deposit",
      year: -1,
      amount: -500,
      worthToday: undefined,
      counted: true,
    },
    {
      label: "First payment",
      year: 0,
      amount: 1000,
      worthToday: presentValue(1000, 0, rate),
    },
    {
      label: "Second payment",
      year: 5,
      amount: 1000,
      worthToday: presentValue(1000, 5, rate),
    },
    {
      label: "Last payment",
      year: lastYear,
      amount: 1000,
      worthToday: presentValue(1000, lastYear, rate),
    },
  ];

  test("at the design's first setting, the values today are its figures, and the time line breaks where years are far apart", () => {
    const { placed } = laidOut(resolved(8, 10), 1000);

    expect(placed.map(({ label }) => label)).toEqual([
      "Deposit",
      "First payment",
      "Second payment",
      "Last payment",
    ]);
    expect(placed.map(({ worthToday }) => worthToday?.toFixed(2))).toEqual([
      undefined,
      "1000.00",
      "680.58",
      "463.19",
    ]);
    expect(
      placed
        .slice(1)
        .reduce((total, { worthToday = 0 }) => total + worthToday, 0)
        .toFixed(2),
    ).toBe("2143.78");
    expect(placed.map(({ breakBefore }) => breakBefore)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  test("a payment moved before another takes its place in order of years, and one moved onto another's year sits beside it with no break", () => {
    const sooner = laidOut(resolved(8, 3), 1000).placed;
    expect(sooner.map(({ label, year }) => `${label} ${year}`)).toEqual([
      "Deposit -1",
      "First payment 0",
      "Last payment 3",
      "Second payment 5",
    ]);
    expect(sooner.map(({ breakBefore }) => breakBefore)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(sooner.map(({ given }) => given)).toEqual([0, 1, 3, 2]);

    const together = laidOut(resolved(8, 5), 1000).placed;
    expect(together.map(({ label }) => label)).toEqual([
      "Deposit",
      "First payment",
      "Second payment",
      "Last payment",
    ]);
    expect(together.map(({ breakBefore }) => breakBefore)).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });

  test("bars share one scale from the deepest outlay to the top: an outlay hangs below the axis, and a refused figure has no bar", () => {
    const { zero, placed } = laidOut(resolved(8, 10), 1000);
    const [deposit, first, second] = placed;

    // From −500 to 1,000: the axis a third of the way up.
    expect(zero).toBeCloseTo(100 / 3);
    expect(deposit.paid?.start).toBeCloseTo(0);
    expect(deposit.paid?.length).toBeCloseTo(100 / 3);
    expect(deposit.today).toBeUndefined();
    expect(deposit.counted).toBe(true);
    expect(first.paid?.start).toBeCloseTo(100 / 3);
    expect(first.paid?.length).toBeCloseTo(200 / 3);
    expect(second.today?.start).toBeCloseTo(100 / 3);
    expect(second.today?.length).toBeCloseTo((680.583197 / 1500) * 100);
  });

  test("an outlay deeper than the top hangs as far below the axis as it goes, and the inflows keep the rest", () => {
    const { zero, placed } = laidOut(
      [
        { label: "Kit", year: 0, amount: -10000, worthToday: -10000 },
        { label: "Year 1", year: 1, amount: 3000, worthToday: 2727.27 },
      ],
      3000,
    );

    expect(zero).toBeCloseTo((10000 / 13000) * 100);
    expect(placed[0].paid?.start).toBeCloseTo(0);
    expect(placed[1].paid?.length).toBeCloseTo((3000 / 13000) * 100);
  });

  test("with nothing below zero the axis is the foot, and a figure past the top stretches the scale for every bar", () => {
    const { zero, placed } = laidOut(
      [
        { label: "Year 1", year: 1, amount: 1000, worthToday: 925.93 },
        { label: "Year 2", year: 2, amount: 2000, worthToday: 1714.68 },
      ],
      1000,
    );

    expect(zero).toBe(0);
    expect(placed.map(({ paid }) => paid?.length)).toEqual([50, 100]);
  });

  test("one payment, or payments all the same, stand alone or side by side at one height; a payment of zero has no bar", () => {
    const one = laidOut(
      [{ label: "The strike", year: 0.5, amount: 50, worthToday: 49.03 }],
      60,
    );
    expect(one.placed).toHaveLength(1);
    expect(one.placed[0].breakBefore).toBe(false);

    const same = laidOut(
      [1, 2, 3].map((year) => ({
        label: `Year ${year}`,
        year,
        amount: 100,
        worthToday: 100,
      })),
      100,
    );
    expect(same.placed.map(({ paid, today }) => [paid, today])).toEqual(
      Array(3).fill([
        { start: 0, length: 100 },
        { start: 0, length: 100 },
      ]),
    );

    const nothing = laidOut(
      [{ label: "Year 6", year: 6, amount: 0, worthToday: 0 }],
      100,
    );
    expect(nothing.placed[0].paid).toBeUndefined();
    expect(nothing.placed[0].today).toBeUndefined();
  });

  test("a payment that goes on forever comes last, off the scale, and a payment whose year was refused comes after the others, past a break", () => {
    const { zero, placed } = laidOut(
      [
        {
          label: "Year 6 on, forever",
          year: 5,
          amount: 75.08,
          worthToday: 51.1,
          forever: true,
        },
        { label: "Year 1", year: 1, amount: 4.08, worthToday: 3.78 },
        { label: "Undated", year: undefined, amount: 4.16, worthToday: 3.57 },
        { label: "Year 2", year: 2, amount: 4.16, worthToday: 3.57 },
      ],
      5,
    );

    expect(placed.map(({ label }) => label)).toEqual([
      "Year 1",
      "Year 2",
      "Undated",
      "Year 6 on, forever",
    ]);
    expect(placed.map(({ breakBefore }) => breakBefore)).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(zero).toBe(0);
    expect(placed[3].paid).toBeUndefined();
    expect(placed[3].today).toBeUndefined();
    expect(placed[0].paid?.length).toBeCloseTo((4.08 / 5) * 100);
  });

  test("a payment given no value today is not counted, which a refused one is", () => {
    const { placed } = laidOut(
      [
        { label: "This year's fee, paid already", year: 0, amount: 100 },
        {
          label: "Year 1",
          year: 1,
          amount: 100,
          worthToday: undefined,
          counted: true,
        },
      ],
      100,
    );
    expect(placed.map(({ counted }) => counted)).toEqual([false, true]);
  });
});

test.each<[number | undefined, string]>([
  [0, "Today"],
  [5, "Year 5"],
  [0.5, "Year 0.5"],
  [-1, "Year −1"],
  [undefined, "—"],
])("a payment at year %s is written %s", (year, words) => {
  expect(yearWritten(year)).toBe(words);
});

test("a forever mark's year is written with forever beneath it, so where it sits is not lost", () => {
  expect(yearLines({ year: 10, forever: true })).toEqual([
    "Year 10",
    "forever",
  ]);
  expect(yearLines({ year: 0, forever: true })).toEqual(["Today", "forever"]);
  expect(yearLines({ year: 10 })).toEqual(["Year 10"]);
});

describe("whether time runs across the pane", () => {
  /** What a time line of these lines of text needs, in rem. */
  const needs = (...places: string[][]) =>
    acrossNeeds(places.map((lines) => Math.max(...lines.map(emWidth))));

  test("a line's width is guessed a little over Inter's, so a time line said to fit does", () => {
    // Inter's widths, measured: 3,855.43 at 4.43 em, Year 10 at 3.57, Today at 2.71.
    expect(emWidth("3,855.43")).toBeGreaterThan(4.43);
    expect(emWidth("3,855.43")).toBeLessThan(4.43 * 1.1);
    expect(emWidth("Year 10")).toBeGreaterThan(3.57);
    expect(emWidth("Today")).toBeGreaterThan(2.71);
  });

  test("a few payments run across any pane 24rem wide or more", () => {
    expect(needs(["1,000", "Today", "1,000.00"])).toBe(24);
  });

  test("the sample's thirteen places run across the smallest screen's pane, 42.25rem, but not a pane of 600 pixels", () => {
    const sample = [
      ["−500", "Year −1", "—"],
      ["1,000", "Today"],
      ...Array.from({ length: 10 }, (_, at) => [
        "1,000",
        `Year ${at + 1}`,
        "909.09",
      ]),
      ["10,000", "Year 10", "forever", "3,855.43"],
    ];
    expect(needs(...sample)).toBeLessThanOrEqual(42.25);
    expect(needs(...sample)).toBeGreaterThan(566 / 16);
  });

  test("twelve payments of tens of thousands and a forever mark run down even the smallest screen's pane", () => {
    expect(
      needs(
        ...Array.from({ length: 12 }, (_, at) => [
          "32,953.50",
          `Year ${at + 1}`,
          "20,446.62",
        ]),
        ["132,681.25", "Year 12", "forever", "65,966.03"],
      ),
    ).toBeGreaterThan(42.25);
  });
});
