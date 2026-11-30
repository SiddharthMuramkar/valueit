"use client";

// ScatterPlot as the Student sees it: a figure read by its title. The points
// and marks are positioned HTML on two scales; the line, the sticks and the
// guides are one inline SVG beneath them. A key under the plot names what is
// drawn, with the marked point's and the guides' figures and, for screen
// readers, the line's; and a table of the points' figures is there for
// screen readers. The view only works out where each mark sits, where the
// line runs and which part of it lies beyond the points, the scales' ticks
// and which words beside the points have room: every figure it writes
// arrives as an amount.

import { createComponentImplementation } from "@a2ui/react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLinkedAmount } from "../../linked-highlighting";
import type { Tone } from "../shared-schema";
import {
  asFigure,
  useWhatChanged,
  WrittenFigure,
  written,
} from "../shared-view";
import { ScatterPlotApi } from "./api";

/** A scale as drawn: from its lowest to its highest. */
type Scale = { lowest: number; highest: number };

/** Where a mark sits on the plot, from its top left, in hundredths. */
type Placed = { x: number; y: number };

type Axis = {
  label: string;
  lowest: number;
  highest: number;
  decimals: number;
};

/**
 * The plot as the view draws it: its properties with each amount resolved to
 * a figure, or to anything else where its finance rule refused.
 */
export type DrawnPlot = {
  title: string;
  x: Axis;
  y: Axis;
  points: { x?: unknown; y?: unknown; label?: string; figure?: unknown }[];
  figures?: string;
  line?: {
    label: string;
    intercept?: unknown;
    slope?: unknown;
    everyMiss?: boolean;
  };
  marked?: { label: string; point?: unknown };
  guides?: { label: string; axis: "x" | "y"; at?: unknown }[];
};

const tones = {
  points: "royal",
  line: "green",
  marked: "rust",
  guide: "grey",
} satisfies Record<string, Tone>;

const tint = (tone: Tone) => `var(--tone-${tone})`;
const quiet = "var(--color-ink-quiet)";

/**
 * The scale an axis gives, stretched to take in every figure drawn on it, so
 * a point the Student moves past the scale, or the line they steer, is never
 * drawn off the plot.
 */
function scaleOf(axis: Scale, figures: number[]): Scale {
  const lowest = Math.min(axis.lowest, ...figures);
  const highest = Math.max(axis.highest, ...figures);
  return { lowest, highest: highest > lowest ? highest : lowest + 1 };
}

/** Where a value sits along a scale: 0 at its lowest, 100 at its highest. */
const along = (value: number, { lowest, highest }: Scale) =>
  ((value - lowest) / (highest - lowest)) * 100;

/** How many places a figure needs, up to eight: 1 for 0.5, 2 for 0.25. */
function placesOf(figure: number) {
  for (let places = 0; places < 8; places++) {
    const scaled = figure * 10 ** places;
    if (Math.abs(Math.round(scaled) - scaled) < 1e-6) return places;
  }
  return 8;
}

/** Round ticks along a scale, at most about `most` steps apart. */
function ticksOn({ lowest, highest }: Scale, most: number) {
  const rough = (highest - lowest) / most;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5].map((times) => times * power).find((at) => at >= rough) ??
    10 * power;
  const places = placesOf(step);
  const ticks: number[] = [];
  for (
    let at = Math.ceil(lowest / step - 1e-9);
    at * step <= highest + step * 1e-9;
    at++
  ) {
    ticks.push(Number((at * step).toFixed(places)));
  }
  return ticks.map((tick) => ({
    tick,
    written: written(tick, { decimals: places, percent: false }),
  }));
}

/**
 * How many `ch` a figure takes at most: a digit or a minus a whole one, and
 * a comma or a point half of one, which none is wider than.
 */
const chOf = (figure: string) =>
  [...figure].reduce((wide, mark) => wide + (/[,.]/.test(mark) ? 0.5 : 1), 0);

/**
 * The ticks across a plot so many `ch` wide: about four steps, and fewer
 * where their figures would touch. Each figure is drawn across from its tick
 * by the tick's own share of the plot, so the ends keep their figures inside;
 * two neighbours a step apart then need the step to hold one figure, its
 * share of the plot again, and a gap of one `ch`. Before the plot is
 * measured, four steps.
 */
export function ticksAcross(scale: Scale, wide?: number) {
  if (wide === undefined) return ticksOn(scale, 4);
  for (const most of [4, 3, 2, 1]) {
    const ticks = ticksOn(scale, most);
    if (ticks.length < 2) return ticks;
    const step =
      ((ticks[1].tick - ticks[0].tick) / (scale.highest - scale.lowest)) * wide;
    const widest = Math.max(...ticks.map(({ written }) => chOf(written)));
    if (step - widest * (1 + step / wide) >= 1) return ticks;
  }
  return ticksOn(scale, 1).slice(0, 1);
}

/** A stroke in the SVG, which keeps its width however the plot stretches. */
function Stroke({
  from,
  to,
  className,
  style,
}: {
  from: Placed;
  to: Placed;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      vectorEffect="non-scaling-stroke"
      className={className}
      style={style}
    />
  );
}

/**
 * A mark in the SVG lit by words about it. A lit amount's outline would be
 * drawn round the mark's box and stretched with the plot, or not drawn at
 * all, so a lit mark has none: it thickens and gains a halo in the colour an
 * outline takes, at once, as an outline appears.
 */
function LitStrokes({
  mark,
  label,
  tone,
  strokes,
  width,
  colour,
  dashed,
}: {
  mark: "line" | "gap" | "guide";
  label: string;
  tone: Tone;
  strokes: { from: Placed; to: Placed; faint?: boolean }[];
  width: number;
  colour: string;
  dashed?: boolean;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <g
      {...linked}
      data-mark={mark}
      className="group outline-none!"
      style={{ "--width": width } as CSSProperties}
    >
      {strokes.map(({ from, to }, at) => (
        <Stroke
          // biome-ignore lint/suspicious/noArrayIndexKey: the strokes never reorder
          key={`halo ${at}`}
          from={from}
          to={to}
          className="opacity-0 transition-none [stroke-width:7] group-data-lit:opacity-100 group-data-link-lit:opacity-100"
          style={{ stroke: "var(--foreground)" }}
        />
      ))}
      {strokes.map(({ from, to, faint }, at) => (
        <Stroke
          // biome-ignore lint/suspicious/noArrayIndexKey: the strokes never reorder
          key={at}
          from={from}
          to={to}
          className={`transition-none [stroke-width:var(--width)] group-data-lit:[stroke-width:4] group-data-link-lit:[stroke-width:4] ${faint ? "opacity-50" : ""}`}
          style={{
            stroke: colour,
            ...(dashed ? { strokeDasharray: "4 3" } : {}),
          }}
        />
      ))}
    </g>
  );
}

/**
 * The part of a stroke from the plot's left edge to its right that lies
 * between its top and its foot, or nothing where it never enters the plot.
 * The drawing shows what runs past its edges, so a stroke along an edge is
 * drawn whole; a line across the plot is cut to the plot here.
 */
function withinPlot(from: Placed, to: Placed): [Placed, Placed] | undefined {
  const rise = to.y - from.y;
  let start = 0;
  let end = 1;
  if (rise === 0) {
    if (from.y < 0 || from.y > 100) return undefined;
  } else {
    const atTop = -from.y / rise;
    const atFoot = (100 - from.y) / rise;
    start = Math.max(0, Math.min(atTop, atFoot));
    end = Math.min(1, Math.max(atTop, atFoot));
    if (start > end) return undefined;
  }
  const at = (share: number) => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + rise * share,
  });
  return [at(start), at(end)];
}

/**
 * The line across the whole plot: faint beyond the points and full between
 * them, so where it runs past the points it reads as a guess.
 */
function LineDrawing({
  label,
  whole,
  amongPoints,
}: {
  label: string;
  whole: [Placed, Placed];
  amongPoints: [Placed, Placed];
}) {
  const inside = withinPlot(...whole) ?? amongPoints;
  return (
    <LitStrokes
      mark="line"
      label={label}
      tone={tones.line}
      strokes={[
        { from: inside[0], to: inside[1], faint: true },
        { from: amongPoints[0], to: amongPoints[1] },
      ]}
      width={2}
      colour={tint(tones.line)}
    />
  );
}

/** The marked point's gap from the line, lit with the marked point. */
function GapStick({
  label,
  from,
  to,
}: {
  label: string;
  from: Placed;
  to: Placed;
}) {
  return (
    <LitStrokes
      mark="gap"
      label={label}
      tone={tones.marked}
      strokes={[{ from, to }]}
      width={2.5}
      colour={tint(tones.marked)}
    />
  );
}

/**
 * A guide: a thin dashed line up the plot at one x, or across it at one y,
 * dashed so it never reads as one of the sticks to the line.
 */
function GuideLine({
  label,
  from,
  to,
}: {
  label: string;
  from: Placed;
  to: Placed;
}) {
  return (
    <LitStrokes
      mark="guide"
      label={label}
      tone={tones.guide}
      strokes={[{ from, to }]}
      width={1.5}
      colour={quiet}
      dashed
    />
  );
}

/** A mark on the plot, as positioned HTML, centred where it sits. */
const markAt = (at: Placed, style?: CSSProperties): CSSProperties => ({
  left: `${at.x}%`,
  top: `${at.y}%`,
  ...style,
});

/**
 * Words beside a mark, on whichever side has more room, wrapping before they
 * would leave the plot. Words that would still leave it, or land on words
 * placed before them, are crowded out and not shown: their figures stay in
 * the key and the table.
 */
function Beside({
  at,
  place,
  crowded,
  children,
}: {
  at: Placed;
  /** Which words keep their room first: the lowest place. */
  place: number;
  crowded: boolean;
  children: ReactNode;
}) {
  const onRight = at.x < 50;
  const room = onRight ? 100 - at.x : at.x;
  const upright =
    at.y < 12 ? "" : at.y > 88 ? "-translate-y-full" : "-translate-y-1/2";
  return (
    <span
      data-beside={place}
      data-crowded={crowded || undefined}
      className={`pointer-events-none absolute w-max text-xs leading-tight text-foreground wrap-anywhere data-crowded:invisible ${upright} ${onRight ? "" : "text-right"}`}
      style={{
        top: `${at.y}%`,
        maxWidth: `calc(${room}% - 0.75rem)`,
        ...(onRight
          ? { left: `calc(${at.x}% + 0.75rem)` }
          : { right: `calc(${100 - at.x}% + 0.75rem)` }),
      }}
    >
      {children}
    </span>
  );
}

/**
 * An amount a point was given, which may be one its finance rule refused:
 * nothing where it was given none.
 */
type Given = { value: unknown };

/**
 * A point's figure, written beside it: lit by words about every point's
 * figure, by the figures' name, or about the point itself.
 */
function PointFigure({
  figure,
  figures,
  label,
}: {
  figure: Given;
  figures: string;
  label?: string;
}) {
  const every = useLinkedAmount(figures);
  const own = useLinkedAmount(label ?? figures);
  return (
    <span
      data-amount=""
      data-lit={every["data-lit"] || own["data-lit"]}
      data-link-lit={every["data-link-lit"] || own["data-link-lit"]}
      className="rounded-xs tabular-nums"
    >
      <NeededFigure value={figure.value} most={2} />
    </span>
  );
}

/** What is written beside a point: its label, its figure, or both. */
function PointWords({
  label,
  figure,
  figures,
}: {
  label?: string;
  figure?: Given;
  figures?: string;
}) {
  const withFigure = figures !== undefined && figure !== undefined;
  return (
    <>
      {label}
      {label && withFigure ? ": " : ""}
      {withFigure && (
        <PointFigure figure={figure} figures={figures} label={label} />
      )}
    </>
  );
}

/** One point: lit when words point at it, or at every point by the title. */
function Dot({
  label,
  title,
  at,
}: {
  label?: string;
  title: string;
  at: Placed;
}) {
  const own = useLinkedAmount(label ?? title, tones.points);
  const every = useLinkedAmount(title, tones.points);
  return (
    <span
      data-amount=""
      data-lit={own["data-lit"] || every["data-lit"]}
      data-link-lit={own["data-link-lit"] || every["data-link-lit"]}
      data-mark="point"
      className="absolute size-2.5 -translate-1/2 rounded-full border border-(--color-canvas)"
      style={markAt(at, { backgroundColor: tint(tones.points) })}
    />
  );
}

/** The marked point: a ring around it, lit with its stick and its key. */
function Ring({ label, at }: { label: string; at: Placed }) {
  const linked = useLinkedAmount(label, tones.marked);
  return (
    <span
      {...linked}
      data-mark="ring"
      className="absolute size-4.5 -translate-1/2 rounded-full border-2"
      style={markAt(at, { borderColor: tint(tones.marked) })}
    />
  );
}

/** The marked point's figures, as the key and the words beside it write them. */
function MarkedPair({
  x,
  y,
  axes,
}: {
  x: unknown;
  y: unknown;
  axes: { x: Axis; y: Axis };
}) {
  return (
    <span className="whitespace-nowrap">
      (
      <WrittenFigure
        value={x}
        shownAs={{ decimals: axes.x.decimals, percent: false }}
      />
      ,{" "}
      <WrittenFigure
        value={y}
        shownAs={{ decimals: axes.y.decimals, percent: false }}
      />
      )
    </span>
  );
}

/** The marked point's figures beside its ring, lit with it. */
function MarkedWords({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const linked = useLinkedAmount(label, tones.marked);
  return (
    <span {...linked} data-mark="marked-words" className="rounded-xs">
      {children}
    </span>
  );
}

/** Where an x guide crosses the line: a diamond, lit with the guide. */
function Crossing({ label, at }: { label: string; at: Placed }) {
  const linked = useLinkedAmount(label, tones.guide);
  return (
    <span
      {...linked}
      data-mark="crossing"
      className="absolute size-2.5 -translate-1/2 rotate-45 border border-(--color-canvas)"
      style={markAt(at, { backgroundColor: tint(tones.line) })}
    />
  );
}

type Swatched = "point" | "line" | "ring" | "guide up" | "guide across";

/** A small drawing of a mark, for the key and the title. */
function Swatch({ kind }: { kind: Swatched }) {
  const look: Record<Swatched, [string, CSSProperties]> = {
    point: ["size-2.5 rounded-full", { backgroundColor: tint(tones.points) }],
    line: ["h-0.5 w-4", { backgroundColor: tint(tones.line) }],
    ring: ["size-3 rounded-full border-2", { borderColor: tint(tones.marked) }],
    "guide up": ["h-3 w-0 border-l-2 border-dashed", { borderColor: quiet }],
    "guide across": [
      "h-0 w-3 border-t-2 border-dashed",
      { borderColor: quiet },
    ],
  };
  const [shape, colour] = look[kind];
  return (
    <span
      aria-hidden="true"
      className={`mr-1.5 inline-block align-middle ${shape}`}
      style={colour}
    />
  );
}

/** One entry in the key, lit by words about what it names. */
function KeyEntry({
  label,
  tone,
  kind,
  changed,
  children,
}: {
  label: string;
  tone?: Tone;
  kind?: Swatched;
  changed?: boolean;
  children: ReactNode;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <li>
      {kind && <Swatch kind={kind} />}
      <span
        {...linked}
        data-changed={changed || undefined}
        className="rounded-xs data-changed:bg-foreground/15"
      >
        {children}
      </span>
    </li>
  );
}

/** Why marks with these names are not drawn, as one note: their rules refused. */
function refusedNote(names: string[], marks: string) {
  if (names.length === 0) return [];
  if (names.length === 1)
    return [`${names[0]} is not drawn: its finance rule refused its amounts.`];
  return [
    `${names.length} ${marks} are not drawn: their finance rules refused their amounts.`,
  ];
}

/**
 * A figure written with the places it needs, from `least` up to `most`: a
 * point's figure, or one of the line's, which have no places of their own.
 */
function NeededFigure({
  value,
  least = 0,
  most,
}: {
  value: unknown;
  least?: number;
  most: number;
}) {
  const figure = asFigure(value);
  const decimals =
    figure === undefined
      ? least
      : Math.max(least, Math.min(most, placesOf(figure)));
  return <WrittenFigure value={value} shownAs={{ decimals, percent: false }} />;
}

/** A box on the page, as `getBoundingClientRect` gives it. */
type Box = { left: number; right: number; top: number; bottom: number };

/**
 * Which words beside the points are crowded out of a plot: each, from the
 * lowest place, keeps its room unless it would leave the plot or land on
 * words already kept.
 */
export function crowdedOut(
  plot: Box,
  words: { place: number; box: Box }[],
): Set<number> {
  const kept: Box[] = [];
  const out = new Set<number>();
  for (const { place, box } of words.toSorted(
    (one, other) => one.place - other.place,
  )) {
    const leaves =
      box.left < plot.left - 0.5 ||
      box.right > plot.right + 0.5 ||
      box.top < plot.top - 0.5 ||
      box.bottom > plot.bottom + 0.5;
    const lands = kept.some(
      (other) =>
        box.left < other.right &&
        box.right > other.left &&
        box.top < other.bottom &&
        box.bottom > other.top,
    );
    if (leaves || lands) out.add(place);
    else kept.push(box);
  }
  return out;
}

/** The words beside the points crowded out, measured once the plot is laid out. */
function useCrowded() {
  const plot = useRef<HTMLDivElement>(null);
  const [crowded, setCrowded] = useState<ReadonlySet<number>>(new Set());
  useLayoutEffect(() => {
    if (!plot.current) return;
    const out = crowdedOut(
      plot.current.getBoundingClientRect(),
      [...plot.current.querySelectorAll<HTMLElement>("[data-beside]")].map(
        (said) => ({
          place: Number(said.dataset.beside),
          box: said.getBoundingClientRect(),
        }),
      ),
    );
    const same =
      out.size === crowded.size && [...out].every((at) => crowded.has(at));
    if (!same) setCrowded(out);
  });
  return { plot, crowded };
}

/**
 * How wide the plot is, in `ch` of its tick figures, measured again as it or
 * its font changes; nothing until it is laid out. Measuring also lays the
 * words beside the points out again.
 */
function useWidth(plot: RefObject<HTMLDivElement | null>) {
  const across = useRef<HTMLDivElement>(null);
  const tenCh = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<{ wide: number; box: string }>();
  useLayoutEffect(() => {
    const row = across.current;
    const probe = tenCh.current;
    const box = plot.current;
    if (!row || !probe || !box) return;
    const measure = () => {
      const ch = probe.offsetWidth / 10;
      if (!(ch > 0)) return;
      const now = {
        wide: row.clientWidth / ch,
        box: `${box.clientWidth} ${box.clientHeight}`,
      };
      setWidth((before) =>
        before?.wide === now.wide && before.box === now.box ? before : now,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const watched of [row, probe, box]) observer.observe(watched);
    return () => observer.disconnect();
  }, [plot]);
  return { across, tenCh, wide: width?.wide };
}

/** ScatterPlot's drawing, from its properties with every amount resolved. */
export function ScatterPlotDrawing({ plot }: { plot: DrawnPlot }) {
  const { title, x, y, points, figures, line, marked } = plot;
  const guides = plot.guides ?? [];

  // Each amount as a figure, or nothing where its finance rule refused.
  const pairs = points.map((point, at) => ({
    name: point.label ?? `Point ${at + 1}`,
    label: point.label,
    figure: Object.hasOwn(point, "figure")
      ? { value: point.figure }
      : undefined,
    x: asFigure(point.x),
    y: asFigure(point.y),
  }));
  const drawn = pairs.flatMap((pair, at) =>
    pair.x === undefined || pair.y === undefined
      ? []
      : [{ ...pair, x: pair.x, y: pair.y, at }],
  );
  const guideFigures = guides.map(({ at }) => asFigure(at));
  const onAxis = (axis: "x" | "y") =>
    guides.flatMap(({ axis: on }, at) => {
      const figure = guideFigures[at];
      return on === axis && figure !== undefined ? [figure] : [];
    });

  // The line needs two points or more that differ in x, and both its
  // figures; otherwise it is left out, with a note.
  const xs = drawn.map((point) => point.x);
  const settled = new Set(xs).size >= 2;
  const intercept = asFigure(line?.intercept);
  const slope = asFigure(line?.slope);
  const lineDrawn = settled && intercept !== undefined && slope !== undefined;
  const heightAt = (atX: number) => (intercept ?? 0) + (slope ?? 0) * atX;

  // The marked point is one of the points, by its place counted from 1.
  const place = asFigure(marked?.point);
  const markedPair =
    place !== undefined && Number.isInteger(place)
      ? pairs[place - 1]
      : undefined;
  const markedAt =
    markedPair?.x !== undefined && markedPair.y !== undefined
      ? { x: markedPair.x, y: markedPair.y }
      : undefined;

  // Each scale holds every point and guide on it. The y scale holds the
  // line too, where it is drawn full, from the first point across to the
  // last, and where an x guide crosses it: so every stick runs to the line,
  // and the crossing is always on the plot.
  const xScale = scaleOf(x, [...xs, ...onAxis("x")]);
  const yScale = scaleOf(y, [
    ...drawn.map((point) => point.y),
    ...onAxis("y"),
    ...(lineDrawn
      ? [Math.min(...xs), Math.max(...xs), ...onAxis("x")].map(heightAt)
      : []),
  ]);
  const plotted = (atX: number, atY: number): Placed => ({
    x: along(atX, xScale),
    y: 100 - along(atY, yScale),
  });
  const onLine = (atX: number) => plotted(atX, heightAt(atX));
  const inside = ({ x, y }: Placed) =>
    x >= -1e-9 && x <= 100 + 1e-9 && y >= -1e-9 && y <= 100 + 1e-9;

  const { plot: plotBox, crowded } = useCrowded();
  const { across, tenCh, wide } = useWidth(plotBox);
  const xTicks = ticksAcross(xScale, wide);
  const yTicks = ticksOn(yScale, 4);
  const widestYTick = yTicks.reduce(
    (widest, { written }) =>
      written.length > widest.length ? written : widest,
    "",
  );

  const everyPoint = useLinkedAmount(title, tones.points);
  const changed = useWhatChanged([markedAt?.x, markedAt?.y, ...guideFigures]);
  const markedPlace = markedAt && place !== undefined ? place - 1 : undefined;

  const notes = [
    ...(points.length === 0 ? ["There are no points to show."] : []),
    ...refusedNote(
      pairs
        .filter((pair) => pair.x === undefined || pair.y === undefined)
        .map(({ name }) => name),
      "points",
    ),
    ...(line && !lineDrawn
      ? settled
        ? refusedNote([line.label], "lines")
        : [
            `${line.label} is not drawn: a line needs two points or more that differ in x.`,
          ]
      : []),
    ...(marked && !markedAt
      ? place === undefined
        ? refusedNote([marked.label], "marks")
        : [
            `${marked.label} is not drawn: ${markedPair ? `point ${place} has no figures` : `there is no point ${place}`}.`,
          ]
      : []),
    ...refusedNote(
      guides
        .filter((_, at) => guideFigures[at] === undefined)
        .map(({ label }) => label),
      "guides",
    ),
  ];

  return (
    <figure className="@container m-0 flex min-h-0 min-w-0 flex-1 flex-col gap-1 text-sm leading-tight">
      <figcaption className="text-muted-foreground">
        <Swatch kind="point" />
        <span {...everyPoint}>{title}</span>
      </figcaption>

      {/* The drawing. What it shows is in the key and the table beneath. */}
      <div
        aria-hidden="true"
        className="grid min-h-32 flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-x-1.5 text-xs text-muted-foreground"
      >
        <p className="col-start-2 pb-1 wrap-break-word">{y.label}</p>
        <div className="relative row-start-2 text-right tabular-nums">
          <span className="invisible block h-0 overflow-hidden">
            {widestYTick}
          </span>
          {yTicks.map(({ tick, written }) => {
            const down = 100 - along(tick, yScale);
            return (
              <span
                key={tick}
                data-tick="y"
                className="absolute right-0"
                style={{ top: `${down}%`, translate: `0 -${down}%` }}
              >
                {written}
              </span>
            );
          })}
        </div>
        <div
          ref={plotBox}
          data-plot=""
          className="relative row-start-2 min-h-28 border-b border-l border-(--color-edge)"
        >
          <svg
            className="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <g style={{ stroke: "var(--color-line)", strokeWidth: 1 }}>
              {xTicks.map(({ tick }) => (
                <Stroke
                  key={`x ${tick}`}
                  from={plotted(tick, yScale.lowest)}
                  to={plotted(tick, yScale.highest)}
                />
              ))}
              {yTicks.map(({ tick }) => (
                <Stroke
                  key={`y ${tick}`}
                  from={plotted(xScale.lowest, tick)}
                  to={plotted(xScale.highest, tick)}
                />
              ))}
            </g>
            {guides.map(({ label, axis }, at) => {
              const figure = guideFigures[at];
              if (figure === undefined) return null;
              return (
                <GuideLine
                  key={label}
                  label={label}
                  from={
                    axis === "x"
                      ? plotted(figure, yScale.lowest)
                      : plotted(xScale.lowest, figure)
                  }
                  to={
                    axis === "x"
                      ? plotted(figure, yScale.highest)
                      : plotted(xScale.highest, figure)
                  }
                />
              );
            })}
            {lineDrawn && line?.everyMiss && (
              <g
                data-mark="misses"
                className="opacity-70"
                style={{ stroke: quiet, strokeWidth: 1 }}
              >
                {drawn.map((point) => (
                  <Stroke
                    key={point.at}
                    from={plotted(point.x, point.y)}
                    to={onLine(point.x)}
                  />
                ))}
              </g>
            )}
            {lineDrawn && line && (
              <LineDrawing
                label={line.label}
                whole={[onLine(xScale.lowest), onLine(xScale.highest)]}
                amongPoints={[onLine(Math.min(...xs)), onLine(Math.max(...xs))]}
              />
            )}
            {lineDrawn && marked && markedAt && (
              <GapStick
                label={marked.label}
                from={plotted(markedAt.x, markedAt.y)}
                to={onLine(markedAt.x)}
              />
            )}
          </svg>
          {drawn.map((point) => (
            <Dot
              key={point.at}
              label={point.label}
              title={title}
              at={plotted(point.x, point.y)}
            />
          ))}
          {lineDrawn &&
            guides.map(({ label, axis }, at) => {
              const figure = guideFigures[at];
              if (axis !== "x" || figure === undefined) return null;
              const crossing = onLine(figure);
              return inside(crossing) ? (
                <Crossing key={label} label={label} at={crossing} />
              ) : null;
            })}
          {marked && markedAt && (
            <Ring label={marked.label} at={plotted(markedAt.x, markedAt.y)} />
          )}
          {drawn.map((point) =>
            point.at !== markedPlace &&
            (point.label ||
              (figures !== undefined && point.figure !== undefined)) ? (
              <Beside
                key={point.at}
                at={plotted(point.x, point.y)}
                place={point.at + 1}
                crowded={crowded.has(point.at + 1)}
              >
                <PointWords
                  label={point.label}
                  figure={point.figure}
                  figures={figures}
                />
              </Beside>
            ) : null,
          )}
          {marked && markedAt && (
            <Beside
              at={plotted(markedAt.x, markedAt.y)}
              place={0}
              crowded={crowded.has(0)}
            >
              <MarkedWords label={marked.label}>
                {(markedPair?.label ||
                  (figures !== undefined &&
                    markedPair?.figure !== undefined)) && (
                  <>
                    <PointWords
                      label={markedPair?.label}
                      figure={markedPair?.figure}
                      figures={figures}
                    />{" "}
                  </>
                )}
                <MarkedPair x={markedAt.x} y={markedAt.y} axes={{ x, y }} />
              </MarkedWords>
            </Beside>
          )}
        </div>
        <div ref={across} className="relative col-start-2 h-4 tabular-nums">
          <span
            ref={tenCh}
            className="invisible absolute top-0 left-0 h-0 w-[10ch]"
          />
          {xTicks.map(({ tick, written }) => {
            const share = along(tick, xScale);
            return (
              <span
                key={tick}
                data-tick="x"
                className="absolute top-0.5 whitespace-nowrap"
                style={{ left: `${share}%`, translate: `-${share}% 0` }}
              >
                {written}
              </span>
            );
          })}
        </div>
        <p className="col-start-2 text-right wrap-break-word">{x.label}</p>
      </div>

      {(line || marked || figures || guides.length > 0) && (
        <ul
          aria-label="Key"
          className="flex flex-wrap gap-x-4 gap-y-0.5 tabular-nums @max-[22rem]:text-xs"
        >
          {line && (
            <KeyEntry label={line.label} tone={tones.line} kind="line">
              {/* A screen reader hears the line's figures with its name, in
                  one run of words. */}
              <span aria-hidden="true">{line.label}</span>
              <span className="sr-only">
                {line.label}: its height where x is 0,{" "}
                <NeededFigure value={intercept} least={y.decimals} most={4} />,
                and its slope, <NeededFigure value={slope} most={4} />
              </span>
            </KeyEntry>
          )}
          {marked && (
            <KeyEntry
              label={marked.label}
              tone={tones.marked}
              kind="ring"
              changed={changed?.[0] || changed?.[1]}
            >
              {marked.label}
              {markedPair?.label ? `: ${markedPair.label}` : ""}{" "}
              <MarkedPair x={markedPair?.x} y={markedPair?.y} axes={{ x, y }} />
            </KeyEntry>
          )}
          {figures && (
            <KeyEntry label={figures}>Beside each point: {figures}</KeyEntry>
          )}
          {guides.map((guide, at) => (
            <KeyEntry
              key={guide.label}
              label={guide.label}
              tone={tones.guide}
              kind={guide.axis === "x" ? "guide up" : "guide across"}
              changed={changed?.[2 + at]}
            >
              {guide.label}:{" "}
              <WrittenFigure
                value={guideFigures[at]}
                shownAs={{
                  decimals: guide.axis === "x" ? x.decimals : y.decimals,
                  percent: false,
                }}
              />
            </KeyEntry>
          ))}
        </ul>
      )}

      <div aria-live="polite" className="text-xs text-muted-foreground">
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">{x.label}</th>
            <th scope="col">{y.label}</th>
            {figures && <th scope="col">{figures}</th>}
          </tr>
        </thead>
        <tbody>
          {pairs.map((pair, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a point is known by its place
            <tr key={at}>
              <th scope="row">{pair.name}</th>
              <td>
                <WrittenFigure
                  value={pair.x}
                  shownAs={{ decimals: x.decimals, percent: false }}
                />
              </td>
              <td>
                <WrittenFigure
                  value={pair.y}
                  shownAs={{ decimals: y.decimals, percent: false }}
                />
              </td>
              {figures && (
                <td>
                  {pair.figure === undefined ? (
                    ""
                  ) : (
                    <NeededFigure value={pair.figure.value} most={2} />
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export const ScatterPlotView = createComponentImplementation(
  ScatterPlotApi,
  ({ props }) => <ScatterPlotDrawing plot={props} />,
);
