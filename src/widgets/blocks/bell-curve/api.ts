// BellCurve: a normal curve drawn from a mean and a spread on a scale, as the
// server and the model know it. One share of it can be shaded, from one
// amount to another, either end open; the share, and the rest outside it,
// arrive worked out by a finance rule. Up to three markers stand on it.
//
// The mean, the spread and the shading's ends say where the curve is drawn;
// the curve writes only its shares and its markers. Every turn is sent this
// schema, so it names nothing more: where a Lesson states a position, such as
// the mean or an end of the shading, a named marker stands on it.

import { z } from "zod";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi, type Tone, tones } from "../shared-schema";

/** The colours of the shaded share and of the rest outside it. */
export const shareTone: Tone = "royal";
export const restTone: Tone = "rust";

/** A figure the curve writes, with its name, which words point at. */
const figure = (example: string) =>
  z
    .object({
      label: z.string().trim().min(1).describe(`Its name: ${example}.`),
      amount,
    })
    .strict();

const places = z.number().int().min(0).max(4);

/**
 * Its amounts keep A2UI's own description. Describing one writes out in full
 * the union A2UI otherwise names in a few characters, which costs every turn
 * more than it saves, so what each amount is goes in the usage, once.
 */
const schema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1)
      .describe("What the curve shows: Share of up days luck alone gives."),
    mean: amount,
    spread: amount,
    lowest: z
      .number()
      .describe(
        "The scale's left end: about three spreads below the mean, wherever it moves.",
      ),
    highest: z
      .number()
      .describe(
        "The scale's right end: about three spreads above the mean, wherever it moves.",
      ),
    shownAs: z
      .object({
        decimals: places,
        percent: z.boolean().describe("Written as a percent, in points."),
      })
      .strict()
      .describe("How the scale and the markers are written."),
    shade: z
      .object({
        from: amount.optional(),
        to: amount.optional(),
        share: figure("Luck's range"),
        rest: figure("Beyond luck's range").optional(),
        decimals: places.describe("The shares' places, as percents."),
      })
      .strict()
      .optional()
      .describe(
        "Shaded from its from to its to; either left out runs to that end.",
      ),
    markers: z
      .array(
        figure("Up days seen")
          .extend({
            tone: z
              .enum(tones)
              .optional()
              .describe("Not the shading's royal or the rest's rust."),
          })
          .strict(),
      )
      .max(3)
      .optional(),
  })
  .strict();

export type BellCurve = z.infer<typeof schema>;

/** An amount written as a plain number, which the check can read. */
const fixed = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** Every figure the curve writes, each with its name. */
const figuresOf = ({ shade, markers = [] }: BellCurve) => [
  ...(shade ? [shade.share] : []),
  ...(shade?.rest ? [shade.rest] : []),
  ...markers,
];

/**
 * Each name given more than once, once, as first written. Two names are one
 * where words would point at both: however they are capitalised or spaced.
 */
const repeated = (labels: string[]) => {
  const named = labels.map(amountNamed);
  return labels.flatMap((_, at) => {
    const first = named.indexOf(named[at]);
    const second = named.indexOf(named[at], first + 1);
    return at === second ? [labels[first]] : [];
  });
};

/** What is wrong with the scale and the curve on it. */
function scaleAndCurve(named: string, curve: BellCurve) {
  const { lowest, highest } = curve;
  if (!(lowest < highest))
    return [
      `${named} has a scale from ${lowest} to ${highest}: make lowest smaller than highest.`,
    ];
  const middle = fixed(curve.mean);
  const width = fixed(curve.spread);
  if (width === undefined) return [];
  if (width <= 0)
    return [
      `${named} has a fixed spread of ${width}, so it never draws its curve: give it a spread above zero.`,
    ];
  // Across a scale narrower than one spread the curve barely bends: a flat
  // line, under which the shading is a box.
  if (width > highest - lowest)
    return [
      `${named} has a fixed spread of ${width}, wider than its whole scale of ${lowest} to ${highest}, so it draws a flat line: write the scale and the spread in the same units, or widen the scale.`,
    ];
  if (
    middle !== undefined &&
    (middle + 4 * width < lowest || middle - 4 * width > highest)
  )
    return [
      `${named} has its curve, around ${middle}, wholly off its scale of ${lowest} to ${highest}: move the scale to take in the curve.`,
    ];
  return [];
}

/** What is wrong with the shading. */
function shading(named: string, { lowest, highest, shade }: BellCurve) {
  if (!shade) return [];
  const wrong: string[] = [];
  const from = fixed(shade.from);
  const to = fixed(shade.to);
  if (shade.from === undefined && shade.to === undefined) {
    wrong.push(
      `${named} shades the whole curve: give its shade a from, a to, or both.`,
    );
  } else if (from !== undefined && to !== undefined && from >= to) {
    wrong.push(
      `${named} shades from ${from} to ${to}: give from the smaller amount.`,
    );
  } else if (
    lowest < highest &&
    ((to !== undefined && to <= lowest) ||
      (from !== undefined && from >= highest))
  ) {
    wrong.push(
      `${named} shades only what lies off its scale of ${lowest} to ${highest}: move the shading or the scale.`,
    );
  } else if (
    lowest < highest &&
    (shade.from === undefined || (from !== undefined && from <= lowest)) &&
    (shade.to === undefined || (to !== undefined && to >= highest))
  ) {
    wrong.push(
      `${named} shades the whole curve: its shading runs from ${from ?? "the far left"} to ${to ?? "the far right"}, taking in all of its scale of ${lowest} to ${highest}. Give it an end on the scale, in the scale's units.`,
    );
  }
  const shares = [shade.share, shade.rest].flatMap((share) => {
    const value = fixed(share?.amount);
    return share && value !== undefined ? [{ ...share, value }] : [];
  });
  const outside = shares.filter(({ value }) => value < 0 || value > 100);
  for (const { label, value } of outside) {
    wrong.push(
      `${named} has its share "${label}" at ${value}: a share of the curve is from 0 to 100, in points.`,
    );
  }
  // A share and the rest outside it make the whole curve: within the last
  // place they are written to, they add to 100.
  const [share, rest] = shares;
  const sum = shares.length === 2 ? share.value + rest.value : 100;
  if (
    outside.length === 0 &&
    Math.abs(sum - 100) > 10 ** -shade.decimals + 1e-9
  ) {
    wrong.push(
      `${named} has its share "${share.label}" at ${share.value} and the rest "${rest.label}" at ${rest.value}, which add to ${Number(sum.toPrecision(12))}, not 100: give each in points, the rest worked out as 100 less the share with subtract.`,
    );
  }
  return wrong;
}

/** A marker in the colour of the shading vanishes into it; in the rest's, it reads as part of the rest. */
function markerTones(named: string, { shade, markers = [] }: BellCurve) {
  return markers.flatMap(({ label, tone }) =>
    shade && tone === shareTone
      ? [
          `${named} has its marker "${label}" in ${tone}, the colour of its shading, where it cannot be seen: give the marker another tone.`,
        ]
      : shade?.rest && tone === restTone
        ? [
            `${named} has its marker "${label}" in ${tone}, the colour of the rest outside its shading, so it reads as part of it: give the marker another tone.`,
          ]
        : [],
  );
}

/**
 * What the schema cannot say: the scale runs left to right, a fixed spread
 * draws a curve, no wider than the scale, and a fixed curve stands on the
 * scale; the shading has an end, and fixed ends lie in order, reach onto the
 * scale and leave some of it unshaded; a fixed share is a share, and a fixed
 * share and rest add to 100; a marker is not drawn in the colour of what it
 * stands on; and each figure has a name of its own that words can point at.
 */
function check(id: string, curve: BellCurve) {
  const named = `The BellCurve "${id}"`;
  const labels = figuresOf(curve).map(({ label }) => label);
  return [
    ...scaleAndCurve(named, curve),
    ...shading(named, curve),
    ...markerTones(named, curve),
    ...repeated(labels).map(
      (label) =>
        `${named} names more than one figure "${label}": give each figure a name of its own.`,
    ),
    ...labels
      .filter((label) => label.includes(")"))
      .map(
        (label) =>
          `${named} names a figure "${label}", with a ")" that words cannot point past: name it without one.`,
      ),
  ];
}

export const BellCurveApi = {
  name: "BellCurve",
  allowedParents: ["Widget"],
  schema,
  usage:
    "A normal curve from a mean and a spread, its standard deviation, with one shaded share and up to three markers. Use it for the chance below or above a value, a range around a figure, or where a figure sits against luck. Work the share out with a finance rule, in points, and the rest as 100 less the share, with subtract. Words point only at the shares and markers, by name: [luck's range](amount:Luck's range), [the share seen](amount:Up days seen). Stand a marker on any other position the brief names, such as the mean or an end of the shading. A marker off the scale is an arrow at its edge.",
  rows: () => 4,
  rowsNote: "A BellCurve takes four rows.",
  check,
} satisfies BlockApi<typeof schema>;
