// LineChart: up to three lines over ordered points, as the server and the
// model know it. Its points run along the bottom, plain numbers in rising
// order; each line has one amount for each point, or one amount for a flat
// line across the chart. A marker stands at one place along the bottom,
// figures are written under the chart, and a stretch shades a span.
//
// Every turn is sent this schema, so its descriptions are short: what the
// model needs that the names and FigureTable's descriptions do not say.

import { z } from "zod";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi, tone } from "../shared-schema";

const words = z.string().trim().min(1);

/** How a figure is written, as `shownAs` is described for FigureTable. */
const writtenAs = z
  .object({
    decimals: z.number().int().min(0).max(4),
    percent: z.boolean(),
  })
  .strict();

const schema = z
  .object({
    title: words,
    axis: words.describe("What runs along the bottom: Rate."),
    points: z
      .array(z.number())
      .min(2)
      .max(30)
      .describe(
        "Rising, spaced by value. For points not to scale, number them 1, 2, 3 and name them.",
      ),
    names: z
      .array(z.string().trim().min(1))
      .optional()
      .describe("Written in place of each point: AAA, AA."),
    percent: z
      .boolean()
      .optional()
      .describe("Whether the points are percents."),
    lowest: z.number(),
    highest: z
      .number()
      .describe("Where an amount goes past the scale, it stretches."),
    shownAs: writtenAs.describe("How the amounts are written."),
    lines: z
      .array(
        z
          .object({
            label: words.describe("As the brief names it: Price today."),
            tone: tone.describe("Its colour, each line its own."),
            amounts: z
              .array(amount)
              .min(1)
              .describe(
                "One for each point, or one alone for a flat line across the chart.",
              ),
          })
          .strict(),
      )
      .min(1)
      .max(5)
      .describe("Up to three across the points, and two flat."),
    marker: z.object({ label: words, at: amount }).strict().optional(),
    figures: z
      .array(
        z
          .object({
            label: words,
            amount,
            shownAs: writtenAs.optional(),
            dot: z
              .boolean()
              .optional()
              .describe("Also drawn on the marker, at its height."),
          })
          .strict(),
      )
      .max(4)
      .optional()
      .describe("Written under the chart."),
    stretch: z
      .object({
        label: words,
        between: z.array(amount).length(2),
      })
      .strict()
      .optional()
      .describe("A span between two places along the bottom, shaded."),
  })
  .strict();

type LineChart = z.infer<typeof schema>;

/**
 * How a place along the bottom is written, for a chart with these points:
 * with up to four places after the point, a true minus below zero, and a
 * percent sign where the points are percents. Its digits are grouped only
 * where a point reaches 10,000, so a year is 2020 and never 2,020.
 */
export function placeWriter(points: number[], percent = false) {
  const grouped = points.some((point) => Math.abs(point) >= 10_000);
  return (place: number) => {
    const digits = Math.abs(place).toLocaleString("en-US", {
      useGrouping: grouped,
      maximumFractionDigits: 4,
    });
    const minus = place < 0 && /[1-9]/.test(digits) ? "−" : "";
    return `${minus}${digits}${percent ? "%" : ""}`;
  };
}

/**
 * The words a point is named by in the Chatbot's words: as the bottom writes
 * it or names it, and, for a written point, as a keyboard types it, with a
 * hyphen for its minus and no commas. Each is told apart however it is
 * capitalised or spaced.
 */
export function pointNamesFor(
  chart: Pick<LineChart, "points" | "names" | "percent">,
) {
  const write = placeWriter(chart.points, chart.percent);
  return chart.points.map((point, at) => {
    const name = chart.names?.[at];
    if (name !== undefined) return [name];
    const written = write(point);
    const typed = written.replace("−", "-").replaceAll(",", "");
    return typed === written ? [written] : [written, typed];
  });
}

/** A LineChart takes five rows of the Widget pane, whatever it holds. */
const rows = () => 5;

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? "" : "s"}`;

/** Each name given more than once, once, however it is capitalised or spaced. */
function repeated(names: string[]) {
  const seen = new Set<string>();
  const twice = new Map<string, string>();
  for (const name of names) {
    const named = amountNamed(name);
    if (seen.has(named) && !twice.has(named)) twice.set(named, name);
    seen.add(named);
  }
  return [...twice.values()];
}

/**
 * What the schema cannot say: the points rise and have one name each, and
 * no two are written alike, the scale runs upwards, each line has one amount
 * for each point or one alone, no more than three run across the points and
 * none of those share a tone, no more than two are flat, no two things share
 * a label, nor take the words that point at a point, so words point at one,
 * a place fixed along the bottom lies within the points, a stretch has two
 * different ends, and a dot has a marker to stand on.
 */
function check(id: string, chart: LineChart) {
  const { points, names, lines, marker, figures = [], stretch } = chart;
  const chartId = `The LineChart "${id}"`;
  const first = points[0];
  const last = points[points.length - 1];
  const fallsAt = points.findIndex(
    (point, at) => at > 0 && point <= points[at - 1],
  );
  const across = lines.filter(({ amounts }) => amounts.length > 1);
  const flat = lines.filter(({ amounts }) => amounts.length === 1);
  const labels = [
    ...lines.map(({ label }) => label),
    ...figures.map(({ label }) => label),
    ...(marker ? [marker.label] : []),
    ...(stretch ? [stretch.label] : []),
  ];
  // The words that point at each point of each line across the points.
  const pointedAt = new Map<string, string>();
  const pointNames = pointNamesFor(chart);
  for (const line of across) {
    for (const words of pointNames.flat()) {
      pointedAt.set(amountNamed(`${line.label}, ${words}`), line.label);
    }
  }
  const [from, to] = stretch?.between ?? [];
  const outside = (what: string, place: unknown) =>
    typeof place === "number" && (place < first || place > last)
      ? [
          `${chartId} has ${what} at ${place}, outside its points, which run from ${first} to ${last}: put it between them, or add points to reach it.`,
        ]
      : [];
  return [
    ...(fallsAt > 0
      ? [
          `${chartId} has its points out of order at ${points[fallsAt - 1]} then ${points[fallsAt]}: give the points in rising order, each larger than the one before.`,
        ]
      : []),
    ...(names && names.length !== points.length
      ? [
          `${chartId} has ${plural(points.length, "point")}, but ${plural(names.length, "name")}: give each point one name, or leave the names out.`,
        ]
      : []),
    ...repeated(names ?? []).map(
      (name) =>
        `${chartId} names more than one point "${name}": give each point a name of its own.`,
    ),
    ...(fallsAt > 0 || names
      ? []
      : repeated(pointNames.map(([written]) => written)).map(
          (written) =>
            `${chartId} has more than one point written ${written}, with up to four places after the point: space the points further apart, or number them 1, 2, 3 and name them.`,
        )),
    ...(chart.lowest < chart.highest
      ? []
      : [
          `${chartId} has a scale from ${chart.lowest} to ${chart.highest}: make its highest larger than its lowest.`,
        ]),
    ...lines.flatMap(({ label, amounts }) =>
      amounts.length === 1 || amounts.length === points.length
        ? []
        : [
            `${chartId} has ${plural(points.length, "point")}, but its line "${label}" has ${plural(amounts.length, "amount")}: give each line one amount for each point, or one alone for a flat line.`,
          ],
    ),
    ...(across.length === 0
      ? [
          `${chartId} has no line across its points, only flat lines: give at least one line one amount for each point.`,
        ]
      : []),
    ...(across.length > 3
      ? [
          `${chartId} has ${across.length} lines across its points: draw no more than three, and the rest as flat lines or another Widget.`,
        ]
      : []),
    ...(flat.length > 2
      ? [
          `${chartId} has ${flat.length} flat lines: draw no more than two, and write the rest as figures under the chart.`,
        ]
      : []),
    ...repeated(across.map((line) => line.tone)).map(
      (tone) =>
        `${chartId} draws more than one line across its points in ${tone}: give each a tone of its own.`,
    ),
    ...repeated(labels).map(
      (label) =>
        `${chartId} has more than one thing labelled "${label}": give each line, figure, marker and stretch a label of its own.`,
    ),
    ...labels.flatMap((label) => {
      const line = pointedAt.get(amountNamed(label));
      return line === undefined
        ? []
        : [
            `${chartId} labels something "${label}", the words that point at one of the points on its line "${line}": give it a label of its own.`,
          ];
    }),
    ...outside("its marker", marker?.at),
    ...(stretch?.between ?? []).flatMap((end) =>
      outside("an end of its stretch", end),
    ),
    ...(stretch && JSON.stringify(from) === JSON.stringify(to)
      ? [
          `${chartId} gives its stretch the same amount at both ends: give it two different ends, or mark the one place with the marker.`,
        ]
      : []),
    ...figures.flatMap(({ label, dot }) =>
      dot && !marker
        ? [
            `${chartId} draws its figure "${label}" as a dot on the marker, but has no marker: add a marker, or leave out dot.`,
          ]
        : [],
    ),
  ];
}

export const LineChartApi = {
  name: "LineChart",
  allowedParents: ["Widget"],
  schema,
  usage:
    "Lines over 2 to 30 ordered points, for anything along an ordered axis: years, tosses, maturities, a share price at expiry, the rate used to discount. A marker stands at one place along the bottom; bind it to a slider to follow it. Words point at a line, figure, marker or stretch by its label, and at a point by its line's label, a comma and the point as the axis writes it, or its name: [the value at 2%](amount:Value of the promise, 2%).",
  rows,
  rowsNote: "A LineChart takes five rows.",
  check,
} satisfies BlockApi<typeof schema>;
