// Histogram: values sorted into bins, as the server and the model know it.
// From 3 to 20 bins of one width, side by side from where the first starts;
// either the values, which the view counts into the bins, or the count in
// each bin, made ahead; up to two markers, each a named amount drawn as a
// line across the bins; and a shaded band for the spread, between two
// amounts. Every amount it marks arrives worked out: the view does only the
// drawing sums, which bin a value falls in and where a mark sits.

import { z } from "zod";
import { roundTo, writeFigure } from "@/lesson-plans/figures";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi, type ShownAs, shownAs } from "../shared-schema";

const label = (example: string) =>
  z
    .string()
    .trim()
    .min(1)
    .describe(`Its name, as the Widget brief has it: ${example}.`);

const schema = z
  .object({
    label: label("Next year's operating profit, twelve trials"),
    counted: z
      .string()
      .trim()
      .min(1)
      .describe("What each bar counts, in the plural, as a heading: Trials."),
    firstBinStart: z
      .number()
      .describe("Where the first bin starts, as a plain number: 12500."),
    binWidth: z
      .number()
      .positive()
      .describe("How wide each bin is, as a plain number: 500."),
    bins: z.number().int().min(3).max(20).describe("How many bins there are."),
    shownAs: shownAs.describe("How marks and edges are written."),
    values: z
      .array(amount)
      .max(100)
      .optional()
      .describe(
        "The values to count, each on the bins unless worked out: one off them goes in the end bin, one on an edge in the bin above.",
      ),
    counts: z
      .array(amount)
      .min(3)
      .max(20)
      .optional()
      .describe("Or each bin's count, made ahead, left to right."),
    markers: z
      .array(z.object({ label: label("Median"), amount }).strict())
      .max(2)
      .optional()
      .describe(
        "Up to two lines across the bins, each a worked-out amount, such as the median.",
      ),
    spread: z
      .object({ label: label("Middle half"), low: amount, high: amount })
      .strict()
      .optional()
      .describe("A shaded band for the spread, from low to high."),
  })
  .strict();

type Histogram = z.infer<typeof schema>;

/** The bins' edges, as the drawing sums and the check read them. */
export type Bins = Pick<Histogram, "firstBinStart" | "binWidth" | "bins">;

/** Where the last bin ends. */
export const lastEdge = ({ firstBinStart, binWidth, bins }: Bins) =>
  firstBinStart + binWidth * bins;

/** Where a bin starts, counted from 0 at the left. */
export const edge = ({ firstBinStart, binWidth }: Bins, at: number) =>
  firstBinStart + binWidth * at;

/** Every edge, the first bin's start to the last bin's end. */
const edges = (bins: Bins) =>
  Array.from({ length: bins.bins + 1 }, (_, at) => edge(bins, at));

/**
 * Whether a figure is written exactly with so many decimals: 2.5 is with 1
 * but not with 0, which writes it 3. The allowance is floating point's alone,
 * so 0.1 × 3, held as 0.30000000000000004, is written exactly as 0.3.
 */
const writesExactly = (figure: number, decimals: number) =>
  Math.abs(roundTo(figure, decimals) - figure) <=
  16 * Number.EPSILON * Math.max(1, Math.abs(figure));

/** The fewest decimals, up to so many, that write every figure exactly. */
function fewestDecimals(figures: number[], most: number) {
  for (let decimals = 0; decimals <= most; decimals++) {
    if (figures.every((figure) => writesExactly(figure, decimals)))
      return decimals;
  }
  return undefined;
}

/**
 * How the edges are written: as the histogram writes its figures, with no
 * more decimals than the edges need, so bins of 50 read 150 to 200 beside a
 * band's 182.5.
 */
export function edgesShownAs(bins: Bins, shownAs: ShownAs): ShownAs {
  const decimals = fewestDecimals(edges(bins), shownAs.decimals);
  return { ...shownAs, decimals: decimals ?? shownAs.decimals };
}

/**
 * A bin's name, which the view writes and the Chatbot's words point at: its
 * two edges, as the histogram writes them, 12,500 to 13,000.
 */
export function binName(bins: Bins, at: number, shownAs: ShownAs) {
  const written = edgesShownAs(bins, shownAs);
  return `${writeFigure(edge(bins, at), written)} to ${writeFigure(edge(bins, at + 1), written)}`;
}

/** Words may write a minus as a hyphen: they point at the bin all the same. */
export const typed = (name: string) => name.replaceAll("−", "-");

/** The ends of a band, as the Chatbot's words point at each. */
export const bandEnds = (band: string) =>
  [`${band}, low end`, `${band}, high end`] as const;

/** Which side of the bins an amount lies off. */
export type Off = "below" | "above";

/**
 * Which side of the bins an amount lies off, if it does. An amount a hair
 * past an end, as floating point may work out 300 for bins up to 300, is on
 * them: the allowance is a billionth of a bin.
 */
export function offBins(value: number, bins: Bins): Off | undefined {
  const hair = 1e-9 * bins.binWidth;
  if (value < bins.firstBinStart - hair) return "below";
  if (value > lastEdge(bins) + hair) return "above";
  return undefined;
}

/** How to bring onto the bins what lies off them on these sides. */
const bringOn = (sides: ReadonlySet<Off>) =>
  sides.size > 1
    ? "start the bins lower, and widen them or add bins"
    : sides.has("below")
      ? "start the bins lower, and widen them or add bins to keep their top"
      : "widen the bins or add bins, or start them higher";

/** A histogram takes about half the Widget pane, whatever it holds. */
const rows = () => 5;

/** Each name given more than once, once. */
const repeated = (names: string[]) => [
  ...new Set(names.filter((name, at) => names.indexOf(name) !== at)),
];

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? "" : "s"}`;

const capitalised = (words: string) =>
  `${words.charAt(0).toUpperCase()}${words.slice(1)}`;

/**
 * What the schema cannot say: it has values or counts, not both, and one
 * count for each bin, each a whole number of things; its edges are written
 * exactly, so its bins and the words about them carry their true figures; no
 * two marks share a name, nor a bin's or a band end's, and none has a bracket
 * words cannot point past, so words point at one thing; a fixed band does not
 * run backwards; and a fixed value or mark stands on the bins, where it can be
 * counted or drawn.
 */
function check(id: string, histogram: Histogram) {
  const { values, counts, bins, markers = [], spread, shownAs } = histogram;
  const named = `The Histogram "${id}"`;
  const written = (figure: number) => writeFigure(figure, shownAs);
  const edgeWritten = edgesShownAs(histogram, shownAs);
  const from = writeFigure(histogram.firstBinStart, edgeWritten);
  const to = writeFigure(lastEdge(histogram), edgeWritten);
  const broken: string[] = [];

  if (values && counts)
    broken.push(
      `${named} has both values and counts: give it the values to count, or the counts made ahead, not both.`,
    );
  else if (!values && !counts)
    broken.push(
      `${named} has nothing to count: give it the values to count, or the count in each bin.`,
    );
  else if (values?.length === 0)
    broken.push(
      `${named} has no values: give it at least one value to count, or the count in each bin.`,
    );
  if (counts && counts.length !== bins)
    broken.push(
      `${named} has ${plural(bins, "bin")}, but ${plural(counts.length, "count")}: give one count for each bin, left to right.`,
    );
  for (const count of counts ?? []) {
    if (typeof count === "number" && !(Number.isInteger(count) && count >= 0))
      broken.push(
        `${named} has a count of ${count}: a count is a whole number, zero or more.`,
      );
  }

  const loose = edges(histogram).find(
    (figure) => !writesExactly(figure, shownAs.decimals),
  );
  const [twice] = repeated(
    edges(histogram).map((figure) => writeFigure(figure, edgeWritten)),
  );
  if (loose !== undefined) {
    const needs = fewestDecimals(edges(histogram), 4);
    const exactly = writeFigure(loose, {
      ...shownAs,
      decimals: fewestDecimals([loose], 8) ?? 8,
    });
    broken.push(
      `${named} has a bin edge at ${exactly}, which it writes as ${written(loose)} with ${plural(shownAs.decimals, "decimal")}, so its bins and the words about them would be wrong: ${needs === undefined ? "" : `write its figures with ${plural(needs, "decimal")}, or `}choose bins that start and step on ${shownAs.decimals === 0 ? "whole figures" : `figures of ${plural(shownAs.decimals, "decimal")}`}.`,
    );
  } else if (twice !== undefined)
    broken.push(
      `${named} has more than one bin edge written ${twice}, so words could not point at one bin: write its figures with more decimals, or widen the bins.`,
    );

  const marks = [
    ...markers.map((marker) => marker.label),
    ...(spread ? [spread.label] : []),
  ];
  for (const mark of repeated(marks.map(amountNamed)))
    broken.push(
      `${named} has more than one marker or band named "${marks.find((each) => amountNamed(each) === mark)}": give each a name of its own.`,
    );
  const binNames = new Set(
    Array.from({ length: bins }, (_, at) => binName(histogram, at, shownAs))
      .flatMap((name) => [name, typed(name)])
      .map(amountNamed),
  );
  const endNames = spread ? bandEnds(spread.label).map(amountNamed) : [];
  for (const mark of new Set(marks)) {
    if (binNames.has(amountNamed(mark)))
      broken.push(
        `${named} has a marker or band named "${mark}", as one of its bins is named: words about it would light both, so name it for what it marks, such as Median.`,
      );
    else if (endNames.includes(amountNamed(mark)))
      broken.push(
        `${named} has a marker named "${mark}", which is how words point at an end of its band: give the marker a name of its own.`,
      );
    if (mark.includes(")"))
      broken.push(
        `${named} has a marker or band named "${mark}", and words cannot point at a name with a ")" in it: name it without brackets, such as Middle half, interquartile range.`,
      );
  }

  if (
    spread &&
    typeof spread.low === "number" &&
    typeof spread.high === "number" &&
    spread.low > spread.high
  )
    broken.push(
      `${named} has its band "${spread.label}" running from ${written(spread.low)} down to ${written(spread.high)}: give its low end first.`,
    );

  // A worked-out value may fall off the bins, into the bin at that end, and
  // the view says so; a fixed one off them is a scale chosen wrong.
  const offValues = (values ?? []).filter(
    (value): value is number =>
      typeof value === "number" && offBins(value, histogram) !== undefined,
  );
  if (offValues.length > 0) {
    const sides = new Set(
      offValues.flatMap((value) => offBins(value, histogram) ?? []),
    );
    broken.push(
      `${named} has ${offValues.length === 1 ? "a fixed value" : `${offValues.length} fixed values`} off its bins, which run from ${from} to ${to}: ${offValues.slice(0, 3).map(written).join(", ")}${offValues.length > 3 ? " and more" : ""}. ${capitalised(bringOn(sides))}; only a value worked out from amounts the Student changes may fall off the bins.`,
    );
  }

  const fixed = [
    ...markers.map(({ label, amount }) => ({ label, amount })),
    ...(spread
      ? [
          { label: bandEnds(spread.label)[0], amount: spread.low },
          { label: bandEnds(spread.label)[1], amount: spread.high },
        ]
      : []),
  ];
  for (const { label, amount } of fixed) {
    const side =
      typeof amount === "number" ? offBins(amount, histogram) : undefined;
    if (typeof amount === "number" && side)
      broken.push(
        `${named} marks "${label}" at ${written(amount)}, off its bins, which run from ${from} to ${to}: ${bringOn(new Set([side]))}.`,
      );
  }
  return broken;
}

export const HistogramApi = {
  name: "Histogram",
  allowedParents: ["Widget"],
  schema,
  usage:
    "Values sorted into bins, drawn as bars, with up to two marker lines and a shaded band for the spread. Use it where a Widget brief shows how values spread out: give the values for it to count, or each bin's count made ahead. Its decimals must write each edge exactly. It works out no average, median or percentile, and draws no curve over the bins: a bell curve is a block of its own. Words point at a marker or the band by its label, at an end of the band by its label then , low end or , high end, and at a bin by its edges, with no more decimals than they need: [the median](amount:Median), [where the middle half starts](amount:Middle half, low end), [the busiest bin](amount:16,500 to 17,000).",
  rows,
  rowsNote: "A Histogram takes five rows.",
  check,
} satisfies BlockApi<typeof schema>;
