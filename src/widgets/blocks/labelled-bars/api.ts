// LabelledBars: up to twelve labelled bars on one scale, as the server and the
// model know it. Each bar has a name, an amount, a tone and, where the brief
// wants one, a second figure written beside it. A run of bars can be marked
// out from the rest, and up to two lines can cross every bar: a sample and
// its average are drawn on the one chart, not a second kind of chart.

import { z } from "zod";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi, tones } from "../shared-schema";

const name = (what: string) => z.string().trim().min(1).describe(what);

/**
 * How a figure is written: the shared shownAs, without its descriptions.
 * FigureTable's shownAs, sent with every turn too, tells the model what each
 * part means, so the chart's and its second figures' are sent without saying
 * it again.
 */
const writtenAs = z
  .object({ decimals: z.number().int().min(0).max(4), percent: z.boolean() })
  .strict();

const schema = z
  .object({
    title: name("The chart's heading."),
    shownAs: writtenAs.describe("How its figures are written."),
    lowest: z
      .number()
      .max(0)
      .describe("Zero or below, as low as any bar or line can go."),
    highest: z
      .number()
      .positive()
      .describe("As high as any bar or line can go."),
    bars: z
      .array(
        z
          .object({
            label: name("The bar's name: Draw 1."),
            amount,
            // The other blocks tell the model what the tones mean.
            tone: z.enum(tones).describe("Its colour."),
            beside: z
              .object({
                label: name("Its name: New price."),
                amount,
                shownAs: writtenAs,
              })
              .strict()
              .optional()
              .describe("A second figure, beside the bar."),
          })
          .strict(),
      )
      .min(1)
      .max(12)
      .describe("Top to bottom, in the brief's order."),
    marked: z
      .object({
        label: name("Its name in the key: Sample."),
        from: amount,
        to: amount,
      })
      .strict()
      .optional()
      .describe(
        "Bars at places from to to, counted from 1, marked out; the rest are hollow. To move an end, bind it to a slider from 1 to the number of bars, step 1.",
      ),
    lines: z
      .array(z.object({ label: name("Its name: Average."), amount }).strict())
      .min(1)
      .max(2)
      .optional()
      .describe("Lines across every bar, each at its amount."),
  })
  .strict();

type LabelledBars = z.infer<typeof schema>;

type Bar = LabelledBars["bars"][number];

/**
 * About how many characters fit on one line of the chart at the smallest
 * screen ValueIt supports: of a bar's name, in the names' column, and of a
 * second figure's name, in the figures' column, which is narrower.
 */
const perLine = { name: 32, beside: 20 };

/** About how many characters a second figure's own figure takes after its name. */
const besideFigure = 6;

/**
 * The lines a bar's row takes: its name's, or its figure's with its second
 * figure's beneath, whichever are more.
 */
const linesOf = ({ label, beside }: Bar) =>
  Math.max(
    Math.ceil(label.length / perLine.name),
    beside
      ? 1 + Math.ceil((beside.label.length + besideFigure) / perLine.beside)
      : 1,
  );

/**
 * The title and the key take about one row of the Widget pane, and each
 * three lines of bars about one more. A bar with a short name takes one line,
 * so twelve such bars take five rows.
 */
const rows = ({ bars }: LabelledBars) =>
  1 + Math.ceil(bars.reduce((lines, bar) => lines + linesOf(bar), 0) / 3);

/**
 * Each name given more than once, once, as it was first given. Words find an
 * amount by its name whatever its case, spacing or apostrophes, so names
 * that differ only in those are the same name.
 */
function repeated(names: string[]) {
  const keys = names.map(amountNamed);
  return names.filter(
    (_, at) =>
      keys.indexOf(keys[at]) === at && keys.lastIndexOf(keys[at]) !== at,
  );
}

/** An amount the model wrote as a plain figure; nothing for a path or a rule's call. */
const fixed = (value: unknown) =>
  typeof value === "number" ? value : undefined;

/**
 * The least part of its scale the longest fixed bar or furthest fixed line
 * may reach; below it every bar is drawn as a sliver.
 */
const leastReach = 0.1;

/**
 * What the schema cannot say: every bar, second figure, line and mark has a
 * name of its own that words can point at; a fixed amount sits on the scale,
 * and a scale of fixed amounts is not so wide that every bar is a sliver; and
 * a fixed end of the marked run is a bar's place, the first at or before the
 * last.
 */
function check(id: string, props: LabelledBars) {
  const { bars, lowest, highest, marked, lines = [] } = props;
  const block = `The LabelledBars "${id}"`;
  const named = [
    ...bars.map(({ label }) => label),
    ...bars.flatMap(({ label, beside }) =>
      beside ? [`${label}, ${beside.label}`] : [],
    ),
    ...lines.map(({ label }) => label),
    ...(marked ? [marked.label] : []),
  ];
  const onTheScale = (what: string, value: unknown) => {
    const figure = fixed(value);
    if (figure === undefined) return [];
    if (figure < lowest)
      return [
        `${block} has ${what} at ${figure}, below its scale's low end of ${lowest}: lower lowest to ${figure} or below.`,
      ];
    if (figure > highest)
      return [
        `${block} has ${what} at ${figure}, above its scale's high end of ${highest}: raise highest to ${figure} or above.`,
      ];
    return [];
  };
  const drawn = [...bars, ...lines].map(({ amount }) => fixed(amount));
  const places = bars.length;
  const isPlace = (value: number) =>
    Number.isInteger(value) && value >= 1 && value <= places;
  const from = fixed(marked?.from);
  const to = fixed(marked?.to);
  return [
    // The Chatbot's words point at a name up to its first ")".
    ...named
      .filter((label) => label.includes(")"))
      .map(
        (label) =>
          `${block} names "${label}" with a ")", which words cannot point at: name it without brackets.`,
      ),
    ...repeated(named).map(
      (label) =>
        `${block} names more than one bar, line or mark "${label}": give each a name of its own, so words point at one. Names that differ only in case, spaces or apostrophes are the same name.`,
    ),
    ...bars.flatMap(({ label, amount }) =>
      onTheScale(`its bar "${label}"`, amount),
    ),
    ...lines.flatMap(({ label, amount }) =>
      onTheScale(`its line "${label}"`, amount),
    ),
    ...tooWide(block, { lowest, highest }, drawn),
    ...[from, to].flatMap((place) =>
      place === undefined || isPlace(place)
        ? []
        : [
            `${block} marks a run at place ${place}, but its bars are at places 1 to ${places}: mark whole places from 1 to ${places}.`,
          ],
    ),
    ...(from !== undefined && to !== undefined && from > to
      ? [
          `${block} marks a run from place ${from} to place ${to}: give from a place at or before to.`,
        ]
      : []),
  ];
}

/**
 * Whether a scale is so much wider than every bar and line on it that each
 * bar is drawn as a sliver. Only where all of them are fixed figures, since
 * an amount the Student sets may reach further, and not where every one is
 * zero, which no scale draws any longer.
 */
function tooWide(
  block: string,
  { lowest, highest }: { lowest: number; highest: number },
  drawn: (number | undefined)[],
) {
  const figures = drawn.filter((figure) => figure !== undefined);
  if (figures.length < drawn.length) return [];
  const reach = Math.max(...figures.map(Math.abs));
  if (reach === 0 || reach >= leastReach * (highest - lowest)) return [];
  const least = Math.min(0, ...figures);
  const most = Math.max(...figures);
  return [
    `${block} has a scale from ${lowest} to ${highest}, but its bars and lines reach no further than ${reach} from zero, so every bar is a sliver: bring lowest in to ${least} or a little below, and highest to ${most > 0 ? `${most} or a little above` : "a little above zero"}.`,
  ];
}

export const LabelledBarsApi = {
  name: "LabelledBars",
  allowedParents: ["Widget"],
  schema,
  usage:
    "Labelled bars on one scale, to compare categories or periods: returns by decade, default rates by rating. Mark out a sample or a picked bar with marked; cross the bars with an average or a pass mark with lines. Tones are not read out: name a group that matters in the labels. Words point at a bar by its label, at its second figure by the bar's label, a comma and the figure's name, and at a line or the mark by its label: [its new price](amount:Fixed bond, New price).",
  rows,
  rowsNote:
    "A LabelledBars takes one row, and one more per three lines of bars: a line per 32 characters of a bar's name or, if more, one plus one per 20 characters of its second figure's name.",
  check,
} satisfies BlockApi<typeof schema>;
