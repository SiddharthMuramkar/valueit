"use client";

// LineChart as the Student sees it: its lines as one inline drawing over the
// points along the bottom, with the flat lines, the marker and the stretch
// laid over it, a key and the figures under it, and a table of every point's
// figures for a screen reader. Words about a line light the line and its
// points, words about one point light that point, and words about a figure,
// the marker or the stretch light it. The view works out only where each
// mark sits: every figure it writes arrives as an amount.

import { createComponentImplementation } from "@a2ui/react";
import type { CSSProperties, ReactNode } from "react";
import { useLinkedAmount } from "../../linked-highlighting";
import type { Tone } from "../shared-schema";
import {
  asFigure,
  useWhatChanged,
  WrittenFigure,
  written,
} from "../shared-view";
import { LineChartApi, placeWriter, pointNamesFor } from "./api";

type Linked = ReturnType<typeof useLinkedAmount>;

/** Where a mark sits in the drawing: a percent across and a percent down. */
type Place = { across: number; down: number };

/** The scale as drawn: its foot and its top. */
type Scale = { lowest: number; highest: number };

/**
 * The scale the chart is drawn on: the one it was given, stretched to take
 * in any amount that goes past it, and opened a little where it would have
 * no height at all, so every amount has a place.
 */
export function drawnScale(
  given: Scale,
  amounts: (number | undefined)[],
): Scale {
  let lowest = Number.isFinite(given.lowest) ? given.lowest : 0;
  let highest = Number.isFinite(given.highest) ? given.highest : lowest;
  for (const amount of amounts) {
    if (amount === undefined) continue;
    lowest = Math.min(lowest, amount);
    highest = Math.max(highest, amount);
  }
  if (highest > lowest) return { lowest, highest };
  const room = Math.abs(lowest) / 10 || 1;
  return { lowest: lowest - room, highest: highest + room };
}

/** The fewest places after the point, up to so many, that write a number whole. */
export function placesFor(value: number, most = 4) {
  for (let places = 0; places < most; places++) {
    // Whole but for the error of floating point, which is in proportion to
    // the number, however small it is.
    const scaled = Math.abs(value) * 10 ** places;
    if (Math.abs(scaled - Math.round(scaled)) <= 1e-6 * scaled) return places;
  }
  return most;
}

/** The round steps a scale is marked in: 1, 2, 2.5 and 5 at each power of ten. */
const roundSteps = [1, 2, 2.5, 5];

/**
 * The marks up the side of a scale: about four round amounts inside it, one
 * step apart, and never fewer than three, and how many places they are
 * written with.
 */
export function scaleMarks({ lowest, highest }: Scale) {
  const rough = (highest - lowest) / 4;
  let power = 10 ** Math.floor(Math.log10(rough));
  let size = roundSteps.findIndex(
    (round) => rough <= round * power * (1 + 1e-9),
  );
  if (size < 0) {
    size = 0;
    power *= 10;
  }
  const marksIn = (step: number) =>
    Math.floor(highest / step + 1e-9) - Math.ceil(lowest / step - 1e-9) + 1;
  for (let smaller = 0; smaller < 8; smaller++) {
    if (marksIn(roundSteps[size] * power) >= 3) break;
    if (size > 0) size -= 1;
    else {
      size = roundSteps.length - 1;
      power /= 10;
    }
  }
  const step = roundSteps[size] * power;
  // As many places as the step needs, so no two marks are written alike
  // however narrow the scale.
  const places = placesFor(step, 12);
  const marks: number[] = [];
  const first = Math.ceil(lowest / step - 1e-9);
  const last = Math.floor(highest / step + 1e-9);
  for (let count = first; count <= last; count++) {
    // Rounded, so a mark is 0.3 and never 0.30000000000000004, nor −0.
    const mark = Number((count * step).toFixed(places)) || 0;
    if (mark !== marks[marks.length - 1]) marks.push(mark);
  }
  return { marks, places };
}

/**
 * Where a place along the bottom sits, in percent of the drawing's width:
 * the first point at 0 and the last at 100, so a place past them lies
 * outside.
 */
export function acrossIn(points: number[]) {
  const first = points[0];
  const span = points[points.length - 1] - first;
  return (place: number) => (span > 0 ? ((place - first) / span) * 100 : 50);
}

/** Where the marker stands, in percent across, or nothing past the points. */
export function markerAcross(at: number | undefined, points: number[]) {
  if (at === undefined) return undefined;
  const across = acrossIn(points)(at);
  return across >= 0 && across <= 100 ? across : undefined;
}

/**
 * The band a stretch shades, in percent across: between its two ends either
 * way round, each cut at the first point or the last, so it never reaches
 * past them. Nothing where an end is missing, or where the band would have
 * no width within the points, as when both ends lie past the same one.
 */
export function bandAcross(ends: (number | undefined)[], points: number[]) {
  const [one, other] = ends;
  if (ends.length !== 2 || one === undefined || other === undefined)
    return undefined;
  const across = acrossIn(points);
  const [a, b] = [one, other].map((end) =>
    Math.min(100, Math.max(0, across(end))),
  );
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  return end > start ? { start, end } : undefined;
}

/**
 * A line's points in the runs it is drawn through. A point whose amount is
 * missing, because its finance rule refused it, breaks the line.
 */
export function runsOf(places: (Place | undefined)[]) {
  const runs: Place[][] = [];
  let run: Place[] = [];
  for (const place of places) {
    if (place) run.push(place);
    else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

/** Where a label along the bottom sits, in percent of the drawing's width. */
export type Spot = {
  at: number;
  start: number;
  width: number;
  align: "left" | "center" | "right";
};

/** About how wide a label along the bottom is, in rem; a long one is cut. */
const widthOf = (words: string) => 0.42 * Math.min(words.length, 14) + 0.5;

/**
 * Which points along the bottom are written, and where, in a drawing about
 * so many rem wide: every point if they all fit, or else every second, every
 * third and so on, the fewest left out that leave no two touching. The last
 * is always written, in place of the one before it where they would touch.
 * The first starts at the left edge and the last ends at the right, so none
 * reaches past the drawing.
 */
export function labelSpots(
  across: number[],
  words: string[],
  drawingRem: number,
): Spot[] {
  const last = across.length - 1;
  const spotAt = (at: number): Spot => {
    const width = Math.min(50, (widthOf(words[at]) / drawingRem) * 100);
    if (at === 0) return { at, start: 0, width, align: "left" };
    if (at === last) return { at, start: 100 - width, width, align: "right" };
    const start = Math.min(100 - width, Math.max(0, across[at] - width / 2));
    return { at, start, width, align: "center" };
  };
  const clears = (before: Spot, after: Spot) =>
    after.start >= before.start + before.width;
  if (last <= 0) return [spotAt(0)];
  for (let every = 1; every < last; every++) {
    const spots = across.flatMap((_, at) =>
      at % every === 0 && at < last ? [spotAt(at)] : [],
    );
    const end = spotAt(last);
    if (spots.length > 1 && !clears(spots[spots.length - 1], end)) spots.pop();
    spots.push(end);
    if (spots.every((spot, at) => at === 0 || clears(spots[at - 1], spot)))
      return spots;
  }
  // Each is at most half the drawing, so the first and the last always fit.
  return [spotAt(0), spotAt(last)];
}

/** Each line's look apart from its colour, so lines differ without it. */
const dashes = [undefined, "7 4", "1.5 4"];
const flatDash = "6 4";

/** A tone as a line is drawn in it: its lighter tint, which reads on the card. */
const tint = (tone: Tone) => `var(--tone-${tone}-words)`;

/** A mark in the drawing: lit where words point at it, without an outline. */
const inDrawing: CSSProperties = { outline: "none" };

/** The halo a lit line is drawn over, since SVG draws no outline. */
const halo =
  "invisible group-data-lit/mark:visible group-data-link-lit/mark:visible";

function LineMark({
  label,
  tone,
  dash,
  runs,
}: {
  label: string;
  tone: Tone;
  dash?: string;
  runs: Place[][];
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <g {...linked} className="group/mark" style={inDrawing}>
      {runs.map((run) => {
        const points = run
          .map(({ across, down }) => `${across},${down}`)
          .join(" ");
        return (
          <g key={points}>
            <polyline
              points={points}
              fill="none"
              stroke="var(--foreground)"
              strokeWidth={7}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className={halo}
            />
            <polyline
              points={points}
              fill="none"
              stroke={tint(tone)}
              strokeWidth={2.5}
              strokeDasharray={dash}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
    </g>
  );
}

function FlatLineMark({
  label,
  tone,
  down,
}: {
  label: string;
  tone: Tone;
  down: number;
}) {
  const linked = useLinkedAmount(label, tone);
  const across = { x1: 0, x2: 100, y1: down, y2: down };
  return (
    <g {...linked} className="group/mark" style={inDrawing}>
      <line
        {...across}
        stroke="var(--foreground)"
        strokeWidth={6}
        vectorEffect="non-scaling-stroke"
        className={halo}
      />
      <line
        {...across}
        stroke={tint(tone)}
        strokeWidth={1.5}
        strokeDasharray={flatDash}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  );
}

/** A mark laid over the drawing, placed in percent of its size. */
const placed = ({ across, down }: Place): CSSProperties => ({
  left: `${across}%`,
  top: `${down}%`,
});

/**
 * A point on a line: lit when words point at it, by either of the names its
 * point goes by, or at its line.
 */
function PointDot({
  labels,
  tone,
  place,
  line,
}: {
  labels: string[];
  tone: Tone;
  place: Place;
  line: Linked;
}) {
  const written = useLinkedAmount(labels[0], tone);
  const typed = useLinkedAmount(labels[1] ?? labels[0], tone);
  const ownLit = written["data-lit"] || typed["data-lit"];
  return (
    <span
      data-amount=""
      data-lit={ownLit || line["data-lit"]}
      data-link-lit={
        written["data-link-lit"] ||
        typed["data-link-lit"] ||
        line["data-link-lit"]
      }
      // Words about the line light each point on it without ringing them all.
      style={{
        ...placed(place),
        backgroundColor: tint(tone),
        ...(ownLit ? {} : inDrawing),
      }}
      className="absolute size-1.5 -translate-1/2 rounded-full"
    />
  );
}

/** A line's points, lit with their line. */
function LinePoints({
  label,
  tone,
  places,
  names,
}: {
  label: string;
  tone: Tone;
  places: (Place | undefined)[];
  names: string[][];
}) {
  const line = useLinkedAmount(label, tone);
  return places.map((place, at) =>
    place ? (
      <PointDot
        key={names[at][0]}
        labels={names[at].map((name) => `${label}, ${name}`)}
        tone={tone}
        place={place}
        line={line}
      />
    ) : null,
  );
}

/** A figure drawn as a dot on the marker, at its height on the scale. */
function MarkerDot({ label, place }: { label: string; place: Place }) {
  const linked = useLinkedAmount(label);
  return (
    <span
      {...linked}
      style={placed(place)}
      className="absolute size-3 -translate-1/2 rounded-full border-2 border-card bg-foreground"
    />
  );
}

/**
 * The marker's place, written above the drawing over the marker, lit with
 * it. It is centred on the marker where there is room, and slides inside
 * where it would reach past either end; a long name is cut at half the
 * drawing's width. Its row is a container, so `cqw` is its width.
 */
function MarkerPlace({
  label,
  across,
  children,
}: {
  label: string;
  across: number;
  children: ReactNode;
}) {
  const linked = useLinkedAmount(label);
  return (
    <span
      {...linked}
      className="absolute top-0 max-w-1/2 truncate font-medium"
      style={{
        ...inDrawing,
        left: `${across}%`,
        translate: `clamp(${-across}cqw, -50%, calc(${100 - across}cqw - 100%))`,
      }}
    >
      {children}
    </span>
  );
}

function MarkerLine({ label, across }: { label: string; across: number }) {
  const linked = useLinkedAmount(label);
  return (
    <span
      {...linked}
      style={{ left: `${across}%` }}
      className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground/70"
    />
  );
}

function StretchBand({
  label,
  start,
  end,
}: {
  label: string;
  start: number;
  end: number;
}) {
  const linked = useLinkedAmount(label);
  return (
    <span
      {...linked}
      style={{ left: `${start}%`, width: `${end - start}%` }}
      className="absolute inset-y-0 border-x border-dashed border-muted-foreground/70 bg-foreground/10"
    />
  );
}

/** The little picture beside a line's entry in the key. */
function LineSwatch({ tone, dash }: { tone: Tone; dash?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 8"
      className="h-2 w-5 shrink-0 overflow-visible"
    >
      <line
        x1={1}
        x2={19}
        y1={4}
        y2={4}
        stroke={tint(tone)}
        strokeWidth={2.5}
        strokeDasharray={dash}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** One entry in the key: lit with what it names. */
function KeyEntry({
  label,
  tone,
  children,
}: {
  label: string;
  tone?: Tone;
  children: ReactNode;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <li {...linked} className="flex items-center gap-1.5 wrap-anywhere">
      {children}
    </li>
  );
}

/**
 * One figure under the chart: its name and its figure, lit together. A
 * figure stays on one line beside its name. A place along the bottom may be
 * a point's long name: it goes under the name where the two do not fit on
 * one line, and wraps there.
 */
function Reading({
  label,
  changed,
  place = false,
  children,
}: {
  label: string;
  changed?: boolean;
  place?: boolean;
  children: ReactNode;
}) {
  const linked = useLinkedAmount(label);
  return (
    <div
      {...linked}
      data-changed={changed || undefined}
      className={`flex items-baseline gap-x-1.5 rounded-xs px-0.5 data-changed:bg-foreground/15 ${place ? "flex-wrap" : ""}`}
    >
      <dt className="text-muted-foreground wrap-anywhere">{label}</dt>
      <dd
        className={`font-medium tabular-nums ${place ? "min-w-0 wrap-break-word" : "whitespace-nowrap"}`}
      >
        {children}
      </dd>
    </div>
  );
}

/**
 * The widths, in rem, the labels along the bottom are chosen for: a drawing
 * in a pane 360 pixels wide, and one at least 30rem wide, where the wider
 * choice takes over.
 */
const drawingWidths = [
  { rem: 15, shown: "@min-[30rem]:hidden" },
  { rem: 30, shown: "hidden @min-[30rem]:block" },
];

export const LineChartView = createComponentImplementation(
  LineChartApi,
  ({ props }) => {
    const { title, axis, points, names, marker, stretch, shownAs } = props;
    const figures = props.figures ?? [];
    const percent = props.percent ?? false;

    // A place along the bottom is written as the model gave it, as a point's
    // name where it lands on a named point, and as a dash where it is refused.
    // Words point at a point by any of the names it goes by.
    const write = placeWriter(points, percent);
    const placeWords = (place: number) =>
      names?.[points.indexOf(place)] ?? write(place);
    const pointLabels = pointNamesFor({ points, names, percent });
    const pointNames = pointLabels.map(([words]) => words);
    const placeWritten = (place: unknown) => {
      const figure = asFigure(place);
      return figure === undefined ? (
        <WrittenFigure value={place} />
      ) : (
        placeWords(figure)
      );
    };

    const lines = props.lines.map((line) => ({
      ...line,
      flat: line.amounts.length === 1,
      figures: (line.amounts as unknown[]).map(asFigure),
    }));
    const across = lines.filter(({ flat }) => !flat);
    const flats = lines.filter(({ flat }) => flat);
    const lineFigures = across.map((line) =>
      points.map((_, at) => line.figures[at]),
    );
    const flatFigures = flats.map((line) => line.figures[0]);
    const figureAmounts = figures.map(({ amount }) => asFigure(amount));
    const markerAt = asFigure(marker?.at);
    const changed = useWhatChanged([
      markerAt,
      ...figureAmounts,
      ...flatFigures,
    ]);

    const drawn = drawnScale(props, [
      ...lineFigures.flat(),
      ...flatFigures,
      ...figureAmounts.filter((_, at) => figures[at].dot),
    ]);
    const { marks, places } = scaleMarks(drawn);
    const markWords = marks.map((mark) =>
      written(mark, { decimals: places, percent: shownAs.percent }),
    );

    const downOf = (amount: number) =>
      ((drawn.highest - amount) / (drawn.highest - drawn.lowest)) * 100;
    const pointsAcross = points.map(acrossIn(points));
    const placesOf = (amounts: (number | undefined)[]) =>
      amounts.map((amount, at) =>
        amount === undefined
          ? undefined
          : { across: pointsAcross[at], down: downOf(amount) },
      );

    // The marker is drawn where its place lies within the points, and the
    // stretch's band only where it does.
    const markerPlace = markerAcross(markerAt, points);
    const ends = (stretch?.between ?? []).map(asFigure);
    const band = bandAcross(ends, points);
    // The key writes the stretch's ends lower first, whichever way round
    // they were given.
    const [fromEnd, toEnd] =
      ends.length === 2 &&
      ends[0] !== undefined &&
      ends[1] !== undefined &&
      ends[0] > ends[1]
        ? [stretch?.between[1], stretch?.between[0]]
        : [stretch?.between[0], stretch?.between[1]];

    const zero = drawn.lowest < 0 && drawn.highest > 0 ? downOf(0) : undefined;
    const gutter = `${Math.max(...markWords.map((words) => words.length)) + 1}ch`;

    return (
      // The drawing takes what room the pane has, between a floor and a ceiling.
      <figure className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 text-sm leading-tight">
        <figcaption className="text-sm text-balance text-muted-foreground">
          {title}
        </figcaption>

        <table className="sr-only">
          <caption>{title}, point by point</caption>
          <thead>
            <tr>
              <th scope="col">{axis}</th>
              {across.map((line) => (
                <th key={line.label} scope="col">
                  {line.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((point, at) => (
              <tr key={point}>
                <th scope="row">{pointNames[at]}</th>
                {across.map((line, place) => (
                  <td key={line.label}>
                    <WrittenFigure
                      value={lineFigures[place][at]}
                      shownAs={shownAs}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div
          aria-hidden="true"
          className="grid max-h-[28rem] min-h-[10rem] flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_minmax(7rem,1fr)_auto_auto] text-xs tabular-nums"
        >
          {/* The marker's place, above it, and kept inside near either end. */}
          <div className="@container relative col-start-2 mx-1.5 h-4">
            {marker && markerPlace !== undefined && (
              <MarkerPlace label={marker.label} across={markerPlace}>
                {placeWritten(marker.at)}
              </MarkerPlace>
            )}
          </div>

          <div className="relative row-start-2" style={{ width: gutter }}>
            {marks.map((mark, at) => (
              <span
                key={mark}
                className="absolute right-1.5 -translate-y-1/2 text-muted-foreground"
                style={{ top: `${downOf(mark)}%` }}
              >
                {markWords[at]}
              </span>
            ))}
          </div>

          <div className="relative row-start-2 mx-1.5 border-b border-l border-border">
            {marks.map((mark) => (
              <span
                key={mark}
                className="absolute inset-x-0 border-t border-border/60"
                style={{ top: `${downOf(mark)}%` }}
              />
            ))}
            {zero !== undefined && (
              <span
                className="absolute inset-x-0 border-t border-muted-foreground"
                style={{ top: `${zero}%` }}
              />
            )}
            {stretch && band && <StretchBand label={stretch.label} {...band} />}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
            >
              {flats.map((line, at) => {
                const amount = flatFigures[at];
                return amount === undefined ? null : (
                  <FlatLineMark
                    key={line.label}
                    label={line.label}
                    tone={line.tone}
                    down={downOf(amount)}
                  />
                );
              })}
              {across.map((line, place) => (
                <LineMark
                  key={line.label}
                  label={line.label}
                  tone={line.tone}
                  dash={dashes[place]}
                  runs={runsOf(placesOf(lineFigures[place]))}
                />
              ))}
            </svg>
            {across.map((line, place) => (
              <LinePoints
                key={line.label}
                label={line.label}
                tone={line.tone}
                names={pointLabels}
                places={placesOf(lineFigures[place])}
              />
            ))}
            {marker && markerPlace !== undefined && (
              <>
                <MarkerLine label={marker.label} across={markerPlace} />
                {figures.map((figure, at) => {
                  const amount = figureAmounts[at];
                  return figure.dot && amount !== undefined ? (
                    <MarkerDot
                      key={figure.label}
                      label={figure.label}
                      place={{ across: markerPlace, down: downOf(amount) }}
                    />
                  ) : null;
                })}
              </>
            )}
          </div>

          {/* A tick at each point, and as many of their names as fit. */}
          <div className="@container relative col-start-2 mx-1.5 h-4">
            {pointsAcross.map((place) => (
              <span
                key={place}
                className="absolute top-0 h-1 w-px bg-border"
                style={{ left: `${place}%` }}
              />
            ))}
            {drawingWidths.map(({ rem, shown }) =>
              labelSpots(pointsAcross, pointNames, rem).map((spot) => (
                <span
                  key={`${rem} ${spot.at}`}
                  className={`absolute top-1 truncate text-muted-foreground ${shown}`}
                  style={{
                    left: `${spot.start}%`,
                    width: `${spot.width}%`,
                    textAlign: spot.align,
                  }}
                >
                  {pointNames[spot.at]}
                </span>
              )),
            )}
          </div>
          <p className="col-start-2 pt-1 text-center text-muted-foreground wrap-anywhere">
            {axis}
          </p>
        </div>

        <ul aria-label="Key" className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {across.map((line, place) => (
            <KeyEntry key={line.label} label={line.label} tone={line.tone}>
              <LineSwatch tone={line.tone} dash={dashes[place]} />
              {line.label}
            </KeyEntry>
          ))}
          {flats.map((line, at) => (
            <KeyEntry key={line.label} label={line.label} tone={line.tone}>
              <LineSwatch tone={line.tone} dash="3 2.5" />
              <span>
                {line.label}{" "}
                <span
                  data-changed={changed?.[1 + figures.length + at] || undefined}
                  className="font-medium whitespace-nowrap tabular-nums data-changed:bg-foreground/15"
                >
                  <WrittenFigure value={flatFigures[at]} shownAs={shownAs} />
                </span>
              </span>
            </KeyEntry>
          ))}
          {stretch && (
            <KeyEntry label={stretch.label}>
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-4 shrink-0 border-x border-dashed border-muted-foreground/70 bg-foreground/20"
              />
              {/* Its ends may be points' long names, so they wrap. */}
              <span className="min-w-0">
                {stretch.label} {placeWritten(fromEnd)} to {placeWritten(toEnd)}
              </span>
            </KeyEntry>
          )}
        </ul>

        {(marker || figures.length > 0) && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1">
            {marker && (
              <Reading label={marker.label} changed={changed?.[0]} place>
                {placeWritten(marker.at)}
              </Reading>
            )}
            {figures.map((figure, at) => (
              <Reading
                key={figure.label}
                label={figure.label}
                changed={changed?.[1 + at]}
              >
                <WrittenFigure
                  value={figure.amount}
                  shownAs={figure.shownAs ?? shownAs}
                />
              </Reading>
            ))}
          </dl>
        )}
      </figure>
    );
  },
);
