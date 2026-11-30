"use client";

// LabelledBars as the Student sees it: a row for each bar, with its name, the
// bar drawn from zero on one scale and its figure, under a key that names the
// marked run and the lines crossing every bar. The drawing is for the eye; a
// screen reader reads the same figures from a table beside it. Words about a
// bar light its name, the bar and its figure; words about a line light the
// line and its key; words about the mark light every bar in the run.

import { createComponentImplementation } from "@a2ui/react";
import { useLinkedAmount } from "../../linked-highlighting";
import type { ShownAs, Tone } from "../shared-schema";
import { asFigure, litTop, WrittenFigure } from "../shared-view";
import { LabelledBarsApi } from "./api";

type Linked = ReturnType<typeof useLinkedAmount>;

export type Scale = { lowest: number; highest: number };

/**
 * The scale the bars are drawn on: the one the model gave, stretched to take
 * in any figure that reaches past it, so no bar runs off the chart.
 */
export function stretched(scale: Scale, figures: (number | undefined)[]) {
  let { lowest, highest } = scale;
  for (const figure of figures) {
    if (figure === undefined) continue;
    lowest = Math.min(lowest, figure);
    highest = Math.max(highest, figure);
  }
  return { lowest, highest };
}

/** Where an amount sits on the scale, in percent of the chart's width from its left end. */
export const placeOf = (value: number, { lowest, highest }: Scale) =>
  ((value - lowest) / (highest - lowest)) * 100;

/**
 * Where a bar runs, in percent of the chart's width: from zero, so long,
 * rightward above zero and leftward below it. A bar with no figure is not
 * drawn.
 */
export function barSpan(figure: number | undefined, scale: Scale) {
  if (figure === undefined) return undefined;
  const zero = placeOf(0, scale);
  return {
    zero,
    length: Math.abs(placeOf(figure, scale) - zero),
    leftward: figure < 0,
  };
}

/**
 * A bar's place in its track, held at its zero end, so the sliver a tiny
 * amount is drawn as grows away from zero on its own side of the line.
 */
const barPlace = ({ zero, length, leftward }: BarSpan) => ({
  ...(leftward ? { right: `${100 - zero}%` } : { left: `${zero}%` }),
  width: `${length}%`,
  minWidth: length > 0 ? 2 : 0,
});

type BarSpan = NonNullable<ReturnType<typeof barSpan>>;

/**
 * Whether the bar at a place, counted from 1, falls in the marked run. A run
 * with an end a finance rule refused marks nothing.
 */
export const inRun = (place: number, from?: number, to?: number) =>
  from !== undefined && to !== undefined && place >= from && place <= to;

/**
 * How each of the two lines is drawn, dashed then dotted, the same in the
 * chart and in the key, so the key tells them apart at any length.
 */
const lineDrawn = [
  [4, 3],
  [2, 2],
].map(([on, off]) => ({
  backgroundImage: `repeating-linear-gradient(to bottom, color-mix(in srgb, var(--foreground) 80%, transparent) 0 ${on}px, transparent ${on}px ${on + off}px)`,
}));

const toneOf = (tone: Tone) => `var(--tone-${tone})`;

/** Lit where words point at it, or at anything else that lights it. */
const litBy = (own: Linked, other?: Linked): Linked => ({
  "data-amount": "",
  "data-lit": own["data-lit"] || other?.["data-lit"],
  "data-link-lit": own["data-link-lit"] || other?.["data-link-lit"],
});

type Bar = {
  label: string;
  amount?: unknown;
  tone: Tone;
  beside?: { label: string; amount?: unknown; shownAs: ShownAs };
};

type Mark = { label: string; from?: unknown; to?: unknown };

type Line = { label: string; amount?: unknown };

/**
 * The chart's properties, each amount as it stands now: a figure, or nothing
 * where a finance rule refused it.
 */
export type Chart = {
  title: string;
  shownAs: ShownAs;
  lowest: number;
  highest: number;
  bars: Bar[];
  marked?: Mark;
  lines?: Line[];
};

/** One bar's row: its name, the bar and its figure, with its second figure beneath. */
function BarRow({
  bar,
  place,
  scale,
  shownAs,
  marked,
  markLinked,
}: {
  bar: Bar;
  place: number;
  scale: Scale;
  shownAs: ShownAs;
  /** Whether it is in the marked run; undefined where nothing is marked. */
  marked?: boolean;
  markLinked?: Linked;
}) {
  const linked = litBy(
    useLinkedAmount(bar.label, bar.tone),
    marked ? markLinked : undefined,
  );
  const span = barSpan(asFigure(bar.amount), scale);
  const hollow = marked === false;
  const tone = toneOf(bar.tone);
  return (
    // Placed in its own row, as the lines across every bar take rows too. The
    // name, the bar and the figure share the row's first line, so a figure
    // stays level with its bar when a long name or a second figure takes
    // more lines beneath.
    <div
      data-place={place}
      data-marked={marked || undefined}
      className="col-span-full grid min-h-[1.125rem] grid-cols-subgrid items-start"
      style={{ gridRow: place }}
    >
      <span {...linked} className="py-px wrap-anywhere">
        {bar.label}
      </span>
      {/* The bar keeps its height when a long name takes more lines. */}
      <span className="relative mt-[0.1875rem] h-3">
        {span && (
          // The bar glides to a new length only where motion is welcome. A
          // bar of a tiny amount is still a sliver, never nothing.
          <span
            className="absolute inset-y-0 motion-safe:transition-[left,right,width] motion-safe:duration-200"
            style={barPlace(span)}
          >
            <span
              {...linked}
              data-bar=""
              data-hollow={hollow || undefined}
              className={`absolute inset-0 rounded-xs forced-color-adjust-none ${hollow ? "" : litTop}`}
              style={
                hollow
                  ? {
                      backgroundColor: `color-mix(in srgb, ${tone} 20%, transparent)`,
                      boxShadow: `inset 0 0 0 1.5px ${tone}`,
                    }
                  : { backgroundColor: tone }
              }
            />
          </span>
        )}
      </span>
      <span className="py-px text-right">
        <span {...linked} className="whitespace-nowrap tabular-nums">
          <WrittenFigure value={bar.amount} shownAs={shownAs} />
        </span>
        {bar.beside && (
          <Beside
            bar={bar.label}
            {...bar.beside}
            tone={bar.tone}
            barLinked={linked}
          />
        )}
      </span>
    </div>
  );
}

/** A bar's second figure: lit by words about it, or about its bar. */
function Beside({
  bar,
  label,
  amount,
  shownAs,
  tone,
  barLinked,
}: {
  bar: string;
  label: string;
  amount?: unknown;
  shownAs: ShownAs;
  tone: Tone;
  barLinked: Linked;
}) {
  const linked = litBy(useLinkedAmount(`${bar}, ${label}`, tone), barLinked);
  return (
    // Its name wraps, inside a word if it must, so it never widens the
    // figures' column past its cap; the figure itself stays on one line.
    <span
      {...linked}
      data-beside=""
      className="block text-[0.6875rem] leading-tight text-muted-foreground wrap-anywhere"
    >
      {label}{" "}
      <span className="whitespace-nowrap tabular-nums">
        <WrittenFigure value={amount} shownAs={shownAs} />
      </span>
    </span>
  );
}

/** A line across every bar, at its amount on the scale. */
function LineAcross({
  line,
  at,
  scale,
}: {
  line: Line;
  at: number;
  scale: Scale;
}) {
  const linked = useLinkedAmount(line.label);
  const figure = asFigure(line.amount);
  if (figure === undefined) return null;
  return (
    <span
      className="absolute inset-y-0 motion-safe:transition-[left] motion-safe:duration-200"
      style={{ left: `${placeOf(figure, scale)}%` }}
    >
      <span
        {...linked}
        data-line={line.label}
        className="absolute inset-y-0 -left-px w-0.5 forced-color-adjust-none"
        style={lineDrawn[at]}
      />
    </span>
  );
}

/** A line's entry in the key: how it is drawn, its name and its figure. */
function LineKey({
  line,
  at,
  shownAs,
}: {
  line: Line;
  at: number;
  shownAs: ShownAs;
}) {
  const linked = useLinkedAmount(line.label);
  return (
    <span {...linked} className="inline-flex items-center gap-1">
      <span
        className="inline-block h-3.5 w-0.5 shrink-0 forced-color-adjust-none"
        style={lineDrawn[at]}
      />
      {line.label}
      <span className="whitespace-nowrap tabular-nums">
        <WrittenFigure value={line.amount} shownAs={shownAs} />
      </span>
    </span>
  );
}

/** What the screen reader reads in place of the drawing: every figure, in a table. */
function FiguresTable({
  title,
  shownAs,
  bars,
  marked,
  lines,
  markedAt,
}: Chart & { lines: Line[]; markedAt: (place: number) => boolean }) {
  const hasBeside = bars.some(({ beside }) => beside);
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">Figure</th>
          {hasBeside && <th scope="col">Beside it</th>}
          {marked && <th scope="col">{marked.label}</th>}
        </tr>
      </thead>
      <tbody>
        {bars.map((bar, at) => (
          <tr key={bar.label}>
            <th scope="row">{bar.label}</th>
            <td>
              <WrittenFigure value={bar.amount} shownAs={shownAs} />
            </td>
            {hasBeside && (
              <td>
                {bar.beside && (
                  <>
                    {bar.beside.label}{" "}
                    <WrittenFigure
                      value={bar.beside.amount}
                      shownAs={bar.beside.shownAs}
                    />
                  </>
                )}
              </td>
            )}
            {marked && <td>{markedAt(at + 1) ? "yes" : "no"}</td>}
          </tr>
        ))}
      </tbody>
      {lines.length > 0 && (
        <tbody>
          {lines.map((line) => (
            <tr key={line.label}>
              <th scope="row">Line: {line.label}</th>
              <td>
                <WrittenFigure value={line.amount} shownAs={shownAs} />
              </td>
              {hasBeside && <td />}
              {marked && <td />}
            </tr>
          ))}
        </tbody>
      )}
    </table>
  );
}

function Bars({ chart, markLinked }: { chart: Chart; markLinked?: Linked }) {
  const { title, shownAs, bars, marked, lines = [] } = chart;
  const scale = stretched(chart, [
    ...bars.map(({ amount }) => asFigure(amount)),
    ...lines.map(({ amount }) => asFigure(amount)),
  ]);
  const from = asFigure(marked?.from);
  const to = asFigure(marked?.to);
  const markedAt = (place: number) => inRun(place, from, to);

  return (
    <div className="@container min-w-0 text-xs leading-tight">
      <p aria-hidden="true" className="pb-1 text-sm text-muted-foreground">
        {title}
      </p>
      {(marked || lines.length > 0) && (
        <p
          aria-hidden="true"
          className="flex flex-wrap gap-x-3 gap-y-0.5 pb-1 text-[0.6875rem] text-muted-foreground"
        >
          {marked && (
            <>
              <span {...markLinked} className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-xs bg-foreground/75 forced-color-adjust-none" />
                {marked.label}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 rounded-xs bg-foreground/15 shadow-[inset_0_0_0_1.5px_var(--foreground)] forced-color-adjust-none" />
                the rest
              </span>
            </>
          )}
          {lines.map((line, at) => (
            <LineKey key={line.label} line={line} at={at} shownAs={shownAs} />
          ))}
        </p>
      )}
      {/* The names, the bars and the figures each keep one column down every
          row; in a narrow pane the names give the bars more of the width.
          The figures' column is no wider than its figures need, and never
          wider than its cap, so a second figure's long name wraps inside it
          and leaves the names and the bars their room. */}
      <div
        aria-hidden="true"
        className="relative grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_fit-content(8rem)] gap-x-2 @max-[22rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_fit-content(6rem)]"
      >
        <span
          className="pointer-events-none relative z-10 col-start-2"
          style={{ gridRow: `1 / span ${bars.length}` }}
        >
          <span
            data-zero=""
            className="absolute inset-y-0 w-px -translate-x-1/2 bg-muted-foreground"
            style={{ left: `${placeOf(0, scale)}%` }}
          />
          {lines.map((line, at) => (
            <LineAcross key={line.label} line={line} at={at} scale={scale} />
          ))}
        </span>
        {bars.map((bar, at) => (
          <BarRow
            key={bar.label}
            bar={bar}
            place={at + 1}
            scale={scale}
            shownAs={shownAs}
            marked={marked ? markedAt(at + 1) : undefined}
            markLinked={markLinked}
          />
        ))}
      </div>
      <FiguresTable {...chart} lines={lines} markedAt={markedAt} />
    </div>
  );
}

/** The bars with a marked run, every bar in it lit by words about the mark. */
function MarkedBars({ chart, mark }: { chart: Chart; mark: Mark }) {
  return <Bars chart={chart} markLinked={useLinkedAmount(mark.label)} />;
}

/** The chart, drawn from its properties: the view's own, or a test's. */
export function LabelledBarsChart({ chart }: { chart: Chart }) {
  return chart.marked ? (
    <MarkedBars chart={chart} mark={chart.marked} />
  ) : (
    <Bars chart={chart} />
  );
}

export const LabelledBarsView = createComponentImplementation(
  LabelledBarsApi,
  ({ props }) => <LabelledBarsChart chart={props} />,
);
