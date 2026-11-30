"use client";

// BellCurve as the Student sees it: a normal curve in one inline SVG, with its
// shaded share, the rest outside it, and its markers, above a key that names
// each figure. The SVG and the key are for the eye; a screen reader reads the
// same figures from a table. The view only draws: where an amount sits on the
// scale and the shape of the curve. Its shares arrive worked out.

import { createComponentImplementation } from "@a2ui/react";
import type { CSSProperties, ReactNode } from "react";
import { useLinkedAmount } from "../../linked-highlighting";
import type { ShownAs, Tone } from "../shared-schema";
import {
  asFigure,
  useWhatChanged,
  WrittenFigure,
  written,
} from "../shared-view";
import { BellCurveApi, restTone, shareTone } from "./api";

/** The plot's own units: the scale runs 0 to 1000 across; the curve stands on 98 and peaks at 6. */
const across = 1000;
const floor = 98;
const peak = 6;

export type Scale = { lowest: number; highest: number };

/** Where an amount sits across the plot, or which side of the scale it lies off. */
export type Place = number | "left" | "right";

export function placeOf(value: number, { lowest, highest }: Scale): Place {
  if (value < lowest) return "left";
  if (value > highest) return "right";
  return ((value - lowest) / (highest - lowest)) * across;
}

/**
 * One end of the shading: an amount, open to run to that end of the curve,
 * or refused, where its finance rule gave no figure.
 */
export type End = number | "open" | "refused";

type Ends = { from?: unknown; to?: unknown };

/**
 * The shading's ends, from what the model wrote and what its amounts came
 * to. A refused finance rule reaches the view as nothing, as an end left out
 * does: what the model wrote tells the two apart.
 */
export function endsOf(wrote: Ends | undefined, cameTo: Ends) {
  const endOf = (written: unknown, value: unknown): End =>
    written === undefined ? "open" : (asFigure(value) ?? "refused");
  return {
    from: endOf(wrote?.from, cameTo.from),
    to: endOf(wrote?.to, cameTo.to),
  };
}

/** What the curve's amounts come to, as the view reads them. */
export type CurveAmounts = Scale & {
  mean?: number;
  spread?: number;
  /** The shading's ends, where it has one. */
  shade?: { from: End; to: End; rest: boolean };
};

/** The curve as drawn, in the plot's units. */
export type CurveDrawing = {
  /** Why there is no curve, where there is none. */
  why?: string;
  /** The curve's line, across the whole scale. */
  line?: string;
  /** The middle of the curve, where it lies on the scale. */
  middle?: { x: number; y: number };
  /** The shaded share, clipped to the scale, where any of it shows. */
  shaded?: string;
  /** The edges of the shading that lie on the scale. */
  edges: { x: number; y: number }[];
  /** The parts outside the shading, where the rest is shown. */
  rest: string[];
};

/** No curve, and why. */
const none = (why: string): CurveDrawing => ({ why, edges: [], rest: [] });

const round = (value: number) => Math.round(value * 10) / 10;

const steps = (from: number, to: number, count: number) =>
  Array.from(
    { length: count + 1 },
    (_, at) => from + ((to - from) * at) / count,
  );

/**
 * Draws the curve: its shape from the mean and the spread, the shading
 * clipped to the scale, and the rest outside it. Its height is the same at
 * its peak however wide it is, so a narrow curve is a spike and a wide one a
 * low hill; the share each part holds is written beside it, not measured off
 * it.
 */
export function drawCurve({
  lowest,
  highest,
  mean,
  spread,
  shade,
}: CurveAmounts): CurveDrawing {
  if (!(lowest < highest))
    return none("No curve: its scale does not run from left to right.");
  if (mean === undefined)
    return none("No curve: its finance rule refused the mean.");
  if (spread === undefined)
    return none("No curve: its finance rule refused the spread.");
  if (spread <= 0)
    return none(
      "No curve: its spread is zero or less, so it has no width to draw.",
    );

  const xOf = (value: number) =>
    round(((value - lowest) / (highest - lowest)) * across);
  const yOf = (value: number) =>
    round(
      floor - Math.exp(-0.5 * ((value - mean) / spread) ** 2) * (floor - peak),
    );
  const clipped = (value: number) => Math.min(highest, Math.max(lowest, value));
  /** The values the curve passes through from one amount to another: evenly, and closer within four spreads of the mean, so a narrow curve keeps its peak. */
  const through = (from: number, to: number) => {
    const near = [
      Math.max(from, mean - 4 * spread),
      Math.min(to, mean + 4 * spread),
    ];
    return [
      ...new Set([
        ...steps(from, to, 48),
        ...(near[0] < near[1] ? steps(near[0], near[1], 96) : []),
        ...(mean > from && mean < to ? [mean] : []),
      ]),
    ].sort((one, other) => one - other);
  };
  const along = (from: number, to: number) =>
    through(from, to)
      .map((value) => `${xOf(value)} ${yOf(value)}`)
      .join(" L ");
  const under = (from: number, to: number) =>
    `M ${xOf(from)} ${floor} L ${along(from, to)} L ${xOf(to)} ${floor} Z`;

  const drawing: CurveDrawing = {
    line: `M ${along(lowest, highest)}`,
    middle:
      mean >= lowest && mean <= highest
        ? { x: xOf(mean), y: yOf(mean) }
        : undefined,
    edges: [],
    rest: [],
  };
  if (!shade || shade.from === "refused" || shade.to === "refused")
    return drawing;

  const from = shade.from === "open" ? lowest : clipped(shade.from);
  const to = shade.to === "open" ? highest : clipped(shade.to);
  if (from < to) {
    drawing.shaded = under(from, to);
    for (const end of [shade.from, shade.to]) {
      if (typeof end === "number" && end > lowest && end < highest)
        drawing.edges.push({ x: xOf(end), y: yOf(end) });
    }
  }
  if (shade.rest) {
    if (from >= to) drawing.rest.push(under(lowest, highest));
    else {
      if (from > lowest) drawing.rest.push(under(lowest, from));
      if (to < highest) drawing.rest.push(under(to, highest));
    }
  }
  return drawing;
}

/** Each marker's line, by its place among the markers: solid, dashed, dotted. */
const dashes = [undefined, "7 4", "2 3"] as const;

const colourOf = (tone?: Tone) =>
  tone ? `var(--tone-${tone})` : "var(--foreground)";

/**
 * How a lit figure in the SVG shows it is lit. SVG ignores outline, so a lit
 * share takes a stroke in ink and fills in deeper, and a lit marker's line
 * keeps its colour and thickens.
 */
const litShare =
  "data-lit:stroke-foreground data-link-lit:stroke-foreground data-lit:[stroke-width:2.5px] data-link-lit:[stroke-width:2.5px] data-lit:[fill-opacity:0.85] data-link-lit:[fill-opacity:0.85]";
const litLine =
  "data-lit:[stroke-width:4.5px] data-link-lit:[stroke-width:4.5px]";

/** A marker's line in the key, drawn as the plot draws it: solid, dashed or dotted. */
const keyLines = [
  "var(--marker)",
  "repeating-linear-gradient(var(--marker) 0 5px, transparent 5px 8px)",
  "repeating-linear-gradient(var(--marker) 0 2px, transparent 2px 4.5px)",
] as const;

/** A figure as a sighted Student reads it in the key, lit when words point at it. */
function KeyFigure({
  label,
  value,
  shownAs,
  tone,
  changed,
  swatch,
}: {
  label: string;
  value: unknown;
  shownAs: ShownAs;
  tone?: Tone;
  changed?: boolean;
  swatch: ReactNode;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <li
      {...linked}
      className="flex min-w-0 items-baseline gap-1.5 rounded-xs wrap-anywhere"
    >
      {swatch}
      <span>{label}</span>
      <span
        data-changed={changed || undefined}
        className="amount whitespace-nowrap font-semibold data-changed:bg-foreground/15"
      >
        {written(value, shownAs)}
      </span>
    </li>
  );
}

/** A part of the curve that holds a named share: the shading or the rest. */
function SharePart({
  label,
  tone,
  paths,
}: {
  label: string;
  tone: Tone;
  paths: string[];
}) {
  const linked = useLinkedAmount(label, tone);
  if (paths.length === 0) return null;
  return (
    <path
      {...linked}
      d={paths.join(" ")}
      fill={colourOf(tone)}
      fillOpacity={0.55}
      vectorEffect="non-scaling-stroke"
      className={`stroke-none ${litShare}`}
    />
  );
}

/** A marker on the scale: a line standing across the plot. */
function MarkerLine({
  label,
  tone,
  x,
  dash,
}: {
  label: string;
  tone?: Tone;
  x: number;
  dash?: string;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <line
      {...linked}
      x1={x}
      x2={x}
      y1={0}
      y2={floor}
      strokeWidth={2}
      strokeDasharray={dash}
      vectorEffect="non-scaling-stroke"
      style={{ "--marker": colourOf(tone) } as CSSProperties}
      className={`stroke-(--marker) ${litLine}`}
    />
  );
}

/** A marker off the scale: an arrow at the edge it lies beyond, with its figure. */
function MarkerArrow({
  label,
  tone,
  side,
  value,
  shownAs,
  stacked,
}: {
  label: string;
  tone?: Tone;
  side: "left" | "right";
  value: number;
  shownAs: ShownAs;
  stacked: number;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <span
      {...linked}
      className="amount absolute rounded-xs bg-card px-0.5 text-xs leading-4 font-semibold whitespace-nowrap"
      style={{
        [side]: 0,
        top: `${stacked * 1.125}rem`,
        color: colourOf(tone),
      }}
    >
      {side === "left"
        ? `← ${written(value, shownAs)}`
        : `${written(value, shownAs)} →`}
    </span>
  );
}

/** What a marker is, for a screen reader. */
const markerSays = (place: Place | undefined) =>
  place === "left"
    ? "a marker, off the scale to the left"
    : place === "right"
      ? "a marker, off the scale to the right"
      : "a marker";

export const BellCurveView = createComponentImplementation(
  BellCurveApi,
  ({ props, context }) => {
    const { label, lowest, highest, shownAs, shade } = props;
    const markers = props.markers ?? [];
    const { from, to } = endsOf(
      context.componentModel.properties.shade,
      shade ?? {},
    );
    const scale = { lowest, highest };
    const mean = asFigure(props.mean);
    const spread = asFigure(props.spread);
    const drawing = drawCurve({
      ...scale,
      mean,
      spread,
      shade: shade && { from, to, rest: shade.rest !== undefined },
    });
    const percents: ShownAs = { decimals: shade?.decimals ?? 0, percent: true };
    const places = markers.map(({ amount }) => {
      const figure = asFigure(amount);
      return figure === undefined || !(lowest < highest)
        ? undefined
        : placeOf(figure, scale);
    });
    const changed = useWhatChanged([
      asFigure(shade?.share.amount),
      asFigure(shade?.rest?.amount),
      ...markers.map(({ amount }) => asFigure(amount)),
    ]);

    const end = (value: End, far: string) =>
      value === "open"
        ? far
        : value === "refused"
          ? "—"
          : written(value, shownAs);
    const shadeSays =
      from === "refused" || to === "refused"
        ? "the share of the curve shaded, though its finance rule refused where the shading lies, so none is drawn"
        : `the share of the curve shaded, from ${end(from, "its far left")} to ${end(to, "its far right")}`;
    const caption = drawing.why
      ? `${label}: ${drawing.why} Its scale runs from ${written(lowest, shownAs)} to ${written(highest, shownAs)}.`
      : `${label}: a normal curve around ${written(mean, shownAs)} with a spread of ${written(spread, shownAs)}, on a scale from ${written(lowest, shownAs)} to ${written(highest, shownAs)}.`;
    // Each arrow takes a line of its own, whichever edge it stands at, so in
    // a narrow plot an arrow at the left never runs into one at the right.
    const arrows = markers.flatMap((_, at) =>
      typeof places[at] === "string" ? [at] : [],
    );

    return (
      // In a narrow pane the words step down a size, so the key keeps its room.
      <figure className="@container flex min-w-0 flex-col gap-1">
        <figcaption className="text-sm text-muted-foreground wrap-break-word">
          {label}
        </figcaption>
        {shade && (
          <ul
            aria-hidden="true"
            className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm leading-tight @max-[22rem]:text-xs"
          >
            <KeyFigure
              label={shade.share.label}
              value={shade.share.amount}
              shownAs={percents}
              tone={shareTone}
              changed={changed?.[0]}
              swatch={
                <span
                  className="inline-block size-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: colourOf(shareTone) }}
                />
              }
            />
            {shade.rest && (
              <KeyFigure
                label={shade.rest.label}
                value={shade.rest.amount}
                shownAs={percents}
                tone={restTone}
                changed={changed?.[1]}
                swatch={
                  <span
                    className="inline-block size-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: colourOf(restTone) }}
                  />
                }
              />
            )}
          </ul>
        )}
        <div className="relative h-20">
          <div aria-hidden="true" className="absolute inset-0">
            {/* A screen reader reads the curve's figures from the table below. */}
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${across} 100`}
              preserveAspectRatio="none"
              className="block size-full overflow-visible"
            >
              {drawing.line !== undefined && shade && (
                <>
                  <SharePart
                    label={shade.share.label}
                    tone={shareTone}
                    paths={drawing.shaded ? [drawing.shaded] : []}
                  />
                  {shade.rest && (
                    <SharePart
                      label={shade.rest.label}
                      tone={restTone}
                      paths={drawing.rest}
                    />
                  )}
                </>
              )}
              <line
                x1={0}
                x2={across}
                y1={floor}
                y2={floor}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                className="stroke-muted-foreground"
              />
              {drawing.middle && (
                <line
                  x1={drawing.middle.x}
                  x2={drawing.middle.x}
                  y1={floor}
                  y2={drawing.middle.y}
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-muted-foreground"
                />
              )}
              {drawing.edges.map(({ x, y }) => (
                <line
                  key={x}
                  x1={x}
                  x2={x}
                  y1={floor}
                  y2={y}
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                  style={{ stroke: colourOf(shareTone) }}
                />
              ))}
              {drawing.line !== undefined && (
                <path
                  d={drawing.line}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-foreground"
                />
              )}
              {markers.map((marker, at) => {
                const place = places[at];
                return typeof place === "number" ? (
                  <MarkerLine
                    // biome-ignore lint/suspicious/noArrayIndexKey: a marker is known by its place among the markers
                    key={at}
                    label={marker.label}
                    tone={marker.tone}
                    x={round(place)}
                    dash={dashes[at]}
                  />
                ) : null;
              })}
            </svg>
            {markers.map((marker, at) => {
              const place = places[at];
              const figure = asFigure(marker.amount);
              if (typeof place !== "string" || figure === undefined)
                return null;
              return (
                <MarkerArrow
                  // biome-ignore lint/suspicious/noArrayIndexKey: a marker is known by its place among the markers
                  key={at}
                  label={marker.label}
                  tone={marker.tone}
                  side={place}
                  value={figure}
                  shownAs={shownAs}
                  stacked={arrows.indexOf(at)}
                />
              );
            })}
          </div>
          {drawing.why && (
            // It stands over the markers, on the card, so they never cross its words.
            <p
              aria-hidden="true"
              className="absolute inset-x-2 top-1/4 mx-auto w-fit rounded-sm bg-card px-2 py-0.5 text-center text-sm text-muted-foreground text-balance"
            >
              {drawing.why}
            </p>
          )}
        </div>
        <div
          aria-hidden="true"
          className="amount flex justify-between gap-2 text-xs text-muted-foreground"
        >
          <span>{written(lowest, shownAs)}</span>
          <span>{written(highest, shownAs)}</span>
        </div>
        {markers.length > 0 && (
          <ul
            aria-hidden="true"
            className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs leading-tight"
          >
            {markers.map((marker, at) => (
              <KeyFigure
                // biome-ignore lint/suspicious/noArrayIndexKey: a marker is known by its place among the markers
                key={at}
                label={marker.label}
                value={marker.amount}
                shownAs={shownAs}
                tone={marker.tone}
                changed={changed?.[2 + at]}
                swatch={
                  <span
                    className="inline-block h-3.5 w-0.5 shrink-0 self-center"
                    style={
                      {
                        "--marker": colourOf(marker.tone),
                        background: keyLines[at],
                      } as CSSProperties
                    }
                  />
                }
              />
            ))}
          </ul>
        )}
        {shade || markers.length > 0 ? (
          <table className="sr-only">
            <caption>{caption}</caption>
            <thead>
              <tr>
                <th scope="col">Figure</th>
                <th scope="col">Amount</th>
                <th scope="col">On the curve</th>
              </tr>
            </thead>
            <tbody>
              {shade && (
                <tr>
                  <th scope="row">{shade.share.label}</th>
                  <td>
                    <WrittenFigure
                      value={shade.share.amount}
                      shownAs={percents}
                    />
                  </td>
                  <td>{shadeSays}</td>
                </tr>
              )}
              {shade?.rest && (
                <tr>
                  <th scope="row">{shade.rest.label}</th>
                  <td>
                    <WrittenFigure
                      value={shade.rest.amount}
                      shownAs={percents}
                    />
                  </td>
                  <td>the share of the curve outside the shading</td>
                </tr>
              )}
              {markers.map((marker, at) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a marker is known by its place among the markers
                <tr key={at}>
                  <th scope="row">{marker.label}</th>
                  <td>
                    <WrittenFigure value={marker.amount} shownAs={shownAs} />
                  </td>
                  <td>{markerSays(places[at])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="sr-only">{caption}</p>
        )}
      </figure>
    );
  },
);
