// PaymentTimeline: payments along a time line, as the server and the model
// know it. Up to twelve payments, each at a year from today with what it is
// worth today beside it, the last of them perhaps a mark for payments that go
// on forever; and an optional total. A payment's year is an amount like any
// other, so a slider can move it.

import { z } from "zod";
import { writeFigure } from "@/lesson-plans/figures";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi } from "../shared-schema";

const places = z.number().int().min(0).max(4);

const schema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .describe("A short heading: The client's three payments."),
    worthTodayHeading: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .optional()
      .describe(
        "What values today are called: In today's prices. Without it, Worth today.",
      ),
    decimals: z
      .object({ payments: places, worthToday: places })
      .strict()
      .describe(
        "Places after the point, as the Lesson Plan writes them: 0 for 1,000, 2 for 680.58.",
      ),
    highest: z
      .number()
      .positive()
      .describe(
        "The top of the scale: the most a payment or value today reaches, whatever the Student sets.",
      ),
    payments: z
      .array(
        z
          .object({
            label: z
              .string()
              .trim()
              .min(1)
              .max(60)
              .describe("Its name: Year 3, or Last payment."),
            year: amount.describe(
              "Years from today, 0 for today; a path or call moves it, never past a forever mark.",
            ),
            amount: amount.describe(
              "The payment. Below zero, money paid out, it hangs below the axis.",
            ),
            worthToday: amount
              .optional()
              .describe(
                "Its present value. Left out where the brief does not count it.",
              ),
            forever: z
              .literal(true)
              .optional()
              .describe(
                "On the last: every payment after its year, forever, off the scale, its amount their value at that year. No year passes it.",
              ),
          })
          .strict(),
      )
      .min(1)
      .max(13)
      .describe(
        "In order of their years: up to twelve, then any forever mark.",
      ),
    total: z
      .object({
        label: z
          .string()
          .trim()
          .min(1)
          .max(60)
          .describe(
            "Names the payments added up; their values today added up are the label, a comma and the heading.",
          ),
        amount: amount.optional().describe("The payments, with add."),
        worthToday: amount.optional().describe("Their values today, with add."),
      })
      .strict()
      .optional(),
  })
  .strict();

type PaymentTimeline = z.infer<typeof schema>;

/** A year as the time line writes it: Today, Year 5, or Year 0.5. */
export const yearWritten = (year?: number) =>
  year === undefined ? "—" : year === 0 ? "Today" : `Year ${writeFigure(year)}`;

/** The lines a payment's year is written in: its year, and forever if it goes on. */
export const yearLines = ({
  year,
  forever,
}: {
  year?: number;
  forever?: boolean;
}) => (forever ? [yearWritten(year), "forever"] : [yearWritten(year)]);

/**
 * About how wide a line of the time line's text is, in em of its font: a
 * little over rather than under, so a time line that is said to fit does.
 */
export function emWidth(text: string) {
  let width = 0;
  for (const letter of text) {
    width += /[\d−+-]/.test(letter)
      ? 0.65
      : /[,.:;' ]/.test(letter)
        ? 0.28
        : letter === "—"
          ? 1
          : /[A-Z%]/.test(letter)
            ? 0.72
            : 0.58;
  }
  return width;
}

/** The smallest the text is drawn across the pane, in rem: any smaller, time runs down it. */
export const smallestText = 0.625;

/** The room beside each payment's text, in rem: its figures' padding and the gap after it. */
export const roomBeside = 0.5;

/** The narrowest pane, in rem, where time runs across it, however few the payments. */
const narrowest = 24;

/**
 * How wide the pane must be, in rem, for time to run across it: room for the
 * widest line of each payment, in em, at the smallest size, side by side.
 */
export const acrossNeeds = (widest: readonly number[]) =>
  Math.max(
    narrowest,
    widest.reduce((room, em) => room + em * smallestText + roomBeside, 0) -
      roomBeside / 2,
  );

const fixed = (value: unknown) =>
  typeof value === "number" ? value : undefined;

/** How wide the time line is, in rem, at the smallest screen ValueIt supports. */
const smallestPane = 42.25;

/**
 * Heights in rem, as drawn at the smallest screen: the most the time line
 * takes in four rows of the Widget pane, and one more row; and where time runs
 * down the page, its key, the row each payment and the total take, and the
 * second line of a forever mark's year.
 */
const tall = {
  fourRows: 17.75,
  anotherRow: 2.5,
  key: 1.75,
  downRow: 1.275,
  forever: 0.9,
};

/**
 * About the widest line of a payment's text, in em, before the Student sets
 * anything: a worked-out figure as wide as the top of the scale, or a hundred
 * times it for a forever mark, and a year that moves as far off as year 20.
 */
function guessedWidest(
  { year, amount, worthToday, forever }: PaymentTimeline["payments"][number],
  { highest, decimals }: PaymentTimeline,
) {
  const text = (figure: unknown, guess: number, places: number) =>
    writeFigure(fixed(figure) ?? guess, { decimals: places });
  const paid = text(
    amount,
    forever ? highest * 100 : highest,
    decimals.payments,
  );
  const today =
    worthToday === undefined
      ? ""
      : text(
          worthToday,
          forever ? (fixed(amount) ?? highest * 100) : highest,
          decimals.worthToday,
        );
  return Math.max(
    emWidth(paid),
    emWidth(today),
    ...yearLines({ year: fixed(year) ?? 20, forever }).map(emWidth),
  );
}

/**
 * Names, payments, bars, years and values today take four rows of the Widget
 * pane where time runs across it at the smallest screen: with more payments,
 * each is narrower. Where their figures are too wide for that, time runs down
 * the page, a row for each payment and the total, and takes more.
 */
function rows(timeline: PaymentTimeline) {
  const { payments, total } = timeline;
  const widest = payments.map((payment) => guessedWidest(payment, timeline));
  if (acrossNeeds(widest) <= smallestPane) return 4;
  const down =
    tall.key +
    tall.downRow * (payments.length + (total ? 1 : 0)) +
    (payments.some(({ forever }) => forever) ? tall.forever : 0);
  return 4 + Math.max(0, Math.ceil((down - tall.fourRows) / tall.anotherRow));
}

/** The most payments a time line shows besides its forever mark. */
const mostPayments = 12;

/** How far above its largest fixed figure the top of the scale may go. */
const mostAbove = 10;

/**
 * Each name the Chatbot's words can point at, as the time line shows it:
 * each payment's and the total's label, and the label, a comma and the
 * values' heading for each value today.
 */
function linkNames({ payments, total, worthTodayHeading }: PaymentTimeline) {
  const heading = worthTodayHeading ?? "Worth today";
  return [...payments, ...(total ? [total] : [])].flatMap(
    ({ label, worthToday }) => [
      label,
      ...(worthToday === undefined ? [] : [`${label}, ${heading}`]),
    ],
  );
}

/**
 * Each name given more than once as words point at it, whatever its
 * capitals, spaces or apostrophes: once, as first given.
 */
const repeated = (names: string[]) => {
  const pointed = names.map(amountNamed);
  return [
    ...new Set(pointed.filter((name, at) => pointed.indexOf(name) !== at)),
  ].map((name) => names[pointed.indexOf(name)]);
};

/**
 * What the schema cannot say: no two figures share a name words point at, so
 * words point at one of them; there are at most twelve payments besides the
 * one that goes on forever, which is the last; a total shows something; and
 * the top of the scale is above every figure fixed on it, but not so far that
 * their bars are too short to see. A figure below zero hangs as deep as it
 * goes, so nothing sets the foot.
 */
function check(id: string, timeline: PaymentTimeline) {
  const { highest, payments, total } = timeline;
  const named = `The PaymentTimeline "${id}"`;
  const lasting = payments.filter(({ forever }) => !forever).length;
  const lastYear = Math.max(
    ...payments.flatMap(({ year, forever }) =>
      forever ? [] : (fixed(year) ?? []),
    ),
  );
  const onTheScale = payments
    .filter(({ forever }) => !forever)
    .flatMap(({ label, amount, worthToday }) => [
      { figure: fixed(amount), given: true, what: `its payment "${label}"` },
      {
        figure: fixed(worthToday),
        given: worthToday !== undefined,
        what: `what "${label}" is worth today`,
      },
    ]);
  const allFixed = onTheScale.every(
    ({ figure, given }) => !given || figure !== undefined,
  );
  const largest = Math.max(...onTheScale.map(({ figure }) => figure ?? 0));
  return [
    ...repeated(linkNames(timeline)).map(
      (name) =>
        `${named} has more than one figure that words would point at as "${name}": give each payment and the total a label of its own, differing in more than capitals or spaces.`,
    ),
    ...(lasting > mostPayments
      ? [
          `${named} has ${lasting} payments besides any forever mark, more than the ${mostPayments} it can show: show at most ${mostPayments}, and mark the last as going on forever if the rest go on.`,
        ]
      : []),
    ...payments.flatMap(({ label, forever, year }, at) =>
      !forever
        ? []
        : at !== payments.length - 1
          ? [
              `${named} marks "${label}" as going on forever, but it is not its last payment: only the last payment can go on forever.`,
            ]
          : (fixed(year) ?? Number.POSITIVE_INFINITY) < lastYear
            ? [
                `${named} has its forever payment "${label}" at year ${fixed(year)}, before its payment at year ${lastYear}: put it at or after the last year.`,
              ]
            : [],
    ),
    ...(total && total.amount === undefined && total.worthToday === undefined
      ? [
          `${named} has a total "${total.label}" with no figure: give it the payments added up, their values today added up, or both.`,
        ]
      : []),
    ...onTheScale.flatMap(({ figure, what }) =>
      figure !== undefined && figure > highest
        ? [
            `${named} has its highest at ${highest}, but ${what} is ${figure}, above it: set highest to the most any payment or value today reaches.`,
          ]
        : [],
    ),
    ...(allFixed && largest > 0 && highest > largest * mostAbove
      ? [
          `${named} has its highest at ${highest}, more than ${mostAbove} times its largest payment or value today, ${largest}, so its bars would be too short to see: set highest to the most any payment or value today reaches.`,
        ]
      : []),
  ];
}

export const PaymentTimelineApi = {
  name: "PaymentTimeline",
  allowedParents: ["Widget"],
  schema,
  usage:
    "Payments on a time line in years from today, each with its value today beneath it; a payment below zero, such as an outlay today, hangs below the axis. Use it for money now against money later, a run of payments, a bond's coupons and face value, or a share's dividends. Words point at a payment or the total by its label, and at its value today by the label, a comma and the values' heading: [the last payment](amount:Last payment) is [worth less now](amount:Last payment, Worth today).",
  rows,
  rowsNote: "A PaymentTimeline takes four rows, more with wide figures.",
  check,
} satisfies BlockApi<typeof schema>;
