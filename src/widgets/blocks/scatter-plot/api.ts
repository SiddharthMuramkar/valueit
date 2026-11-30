// ScatterPlot: pairs of values as points, as the server and the model know
// it. Two scales, up to 60 points, each with an optional label and figure
// written beside it, an optional straight line given by its intercept and
// slope, one marked point whose gap from the line is drawn as a stick, and up
// to two guide lines. Every amount arrives worked out: the block draws the
// line, and never fits it. It writes no figure beyond the points' own, the
// line's and the guides': a gap or a correlation goes in a FigureTable
// beside it.

import { z } from "zod";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi } from "../shared-schema";

/** A name words point at, with an example. */
const name = (example: string) => z.string().trim().min(1).describe(example);

const axis = (example: string) =>
  z
    .object({
      label: name(example),
      lowest: z.number(),
      highest: z.number(),
      decimals: z.number().int().min(0).max(4),
    })
    .strict();

const schema = z
  .object({
    title: name("Ten winter mornings"),
    x: axis("Morning temperature, °C"),
    y: axis("Return on equity, %"),
    points: z
      .array(
        z
          .object({
            x: amount,
            y: amount,
            label: name("Day 10").optional(),
            figure: amount.optional(),
          })
          .strict(),
      )
      .max(60),
    figures: name(
      "The points' figures, with a unit: Temperature, °C",
    ).optional(),
    line: z
      .object({
        label: name("Best fit"),
        intercept: amount,
        slope: amount,
        everyMiss: z
          .boolean()
          .optional()
          .describe("A stick from every point to the line."),
      })
      .strict()
      .optional()
      .describe("Its intercept is its height at x 0."),
    marked: z
      .object({ label: name("Day marked"), point: amount })
      .strict()
      .optional()
      .describe(
        "Its point is its place from 1. A slider for it: 1 to the number of points, step 1.",
      ),
    guides: z
      .array(
        z
          .object({
            label: name("Average temperature"),
            axis: z.enum(["x", "y"]).describe("x: up the plot. y: across it."),
            at: amount,
          })
          .strict(),
      )
      .min(1)
      .max(2)
      .optional(),
  })
  .strict();

type ScatterPlot = z.infer<typeof schema>;

/**
 * The plot takes five rows of the Widget pane however many points it holds:
 * the title, the drawing and the key.
 */
const rows = (_plot: ScatterPlot) => 5;

/** Most points that can have words written beside them before they crowd. */
const mostLabelled = 12;

/** The longest label written beside a point that still reads beside it. */
const longestLabel = 40;

/** Every name words can point at. */
const namesOf = ({
  title,
  points,
  figures,
  line,
  marked,
  guides,
}: ScatterPlot) => [
  title,
  ...points.flatMap(({ label }) => (label ? [label] : [])),
  ...(figures ? [figures] : []),
  ...(line ? [line.label] : []),
  ...(marked ? [marked.label] : []),
  ...(guides ?? []).map(({ label }) => label),
];

/**
 * Each name given more than once, however it is capitalised or spaced, once,
 * as it is first written.
 */
function repeated(names: string[]) {
  const named = names.map(amountNamed);
  return names.flatMap((_, at) => {
    const first = named.indexOf(named[at]);
    const again = first !== at && named.indexOf(named[at], first + 1) === at;
    return again ? [names[first]] : [];
  });
}

/** A fixed figure, or nothing for an amount that moves. */
const fixed = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** A worked figure as a message writes it, without floating point's dust. */
const shown = (value: number) => Number(value.toPrecision(10));

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? "" : "s"}`;

/**
 * Where a fixed line runs beyond the y scale over the stretch it is drawn
 * full: from the least to the most fixed x of its points and its x guides.
 * The view stretches its scale to hold the line there, so a fixed line
 * beyond it would squash the points, or show a line that misses them all.
 */
function lineBeyond(block: string, plot: ScatterPlot) {
  const { line, points, guides, y } = plot;
  const intercept = fixed(line?.intercept);
  const slope = fixed(line?.slope);
  if (!line || intercept === undefined || slope === undefined) return [];
  const xs = points.flatMap(({ x }) => {
    const at = fixed(x);
    return at === undefined ? [] : [at];
  });
  // Fewer than two x's leave the line out, with a note.
  if (new Set(xs).size < 2) return [];
  const across = [
    ...xs,
    ...(guides ?? []).flatMap(({ axis, at }) => {
      const figure = fixed(at);
      return axis === "x" && figure !== undefined ? [figure] : [];
    }),
  ];
  const from = Math.min(...across);
  const to = Math.max(...across);
  const ends = [from, to].map((at) => shown(intercept + slope * at));
  if (ends.every((end) => end >= y.lowest && end <= y.highest)) return [];
  return [
    `${block} has its line "${line.label}" from y ${ends[0]} to y ${ends[1]} between x ${from} and x ${to}, beyond its y scale of ${y.lowest} to ${y.highest}: widen the y scale to hold it, or check its intercept is its height where x is 0.`,
  ];
}

/**
 * What the schema cannot say: each scale runs upwards and holds every figure
 * fixed on it, a fixed line too; every name words can point at names one
 * thing; the words written beside points stay few and short enough to read;
 * a point's figure says what it is; and the marked point is one of the
 * points.
 */
function check(id: string, plot: ScatterPlot) {
  const { points, figures, marked, guides } = plot;
  const block = `The ScatterPlot "${id}"`;
  const problems: string[] = [];
  let upwards = true;
  for (const which of ["x", "y"] as const) {
    const { lowest, highest } = plot[which];
    if (!(lowest < highest)) {
      upwards = false;
      problems.push(
        `${block} has its ${which} scale from ${lowest} to ${highest}: give it a lowest below its highest.`,
      );
      continue;
    }
    const placed = [
      ...points.map((point, at) => ({
        what: point.label ? `point "${point.label}"` : `point ${at + 1}`,
        value: fixed(point[which]),
      })),
      ...(guides ?? []).flatMap((guide) =>
        guide.axis === which
          ? [{ what: `guide "${guide.label}"`, value: fixed(guide.at) }]
          : [],
      ),
    ];
    for (const { what, value } of placed) {
      if (value === undefined || (value >= lowest && value <= highest))
        continue;
      problems.push(
        `${block} has its ${what} at ${which} ${value}, outside its ${which} scale of ${lowest} to ${highest}: widen the scale to hold it.`,
      );
    }
  }
  if (upwards) problems.push(...lineBeyond(block, plot));
  for (const named of repeated(namesOf(plot))) {
    problems.push(
      `${block} gives more than one thing the name "${named}": give each its own, so words point at one.`,
    );
  }
  for (const [at, { label }] of points.entries()) {
    if (label && label.length > longestLabel) {
      problems.push(
        `${block} labels point ${at + 1} "${label}", ${label.length} characters written beside its point: keep a point's label to ${longestLabel}, and say more in your words.`,
      );
    }
  }
  const labelled = points.filter(
    ({ label, figure }) => label || figure !== undefined,
  ).length;
  if (labelled > mostLabelled) {
    problems.push(
      `${block} writes a label or a figure beside ${plural(labelled, "point")}: write beside at most ${mostLabelled}, and let words light the rest together by its title.`,
    );
  }
  if (!figures && points.some(({ figure }) => figure !== undefined)) {
    problems.push(
      `${block} writes a figure beside a point, but has no figures to say what they are: add figures, naming them with their unit.`,
    );
  }
  const markedPoint = fixed(marked?.point);
  if (marked && points.length === 0) {
    problems.push(
      `${block} marks a point, but has no points: add its points, or leave the mark out.`,
    );
  } else if (
    markedPoint !== undefined &&
    !(
      Number.isInteger(markedPoint) &&
      markedPoint >= 1 &&
      markedPoint <= points.length
    )
  ) {
    problems.push(
      `${block} marks point ${markedPoint}, but its points run from 1 to ${points.length}: mark one of them by its place.`,
    );
  }
  return problems;
}

export const ScatterPlotApi = {
  name: "ScatterPlot",
  allowedParents: ["Widget"],
  schema,
  usage:
    "Pairs of values as points; each scale holds every point whatever the Student sets. Its line is drawn, never fitted. The marked point's gap to the line is a stick. An x guide's crossing with the line is marked. Words point at all points by the title, at their figures by figures, at anything else by its label: [the line](amount:Best fit). Put a slope, gap or correlation in a FigureTable.",
  rows,
  rowsNote: "A ScatterPlot takes five.",
  check,
} satisfies BlockApi<typeof schema>;
