"use client";

// Histogram as the Student sees it: bars on one scale of bins, with marker
// lines across them and a shaded band for the spread, named by its label.
// The bars, lines and band are positioned HTML, hidden from screen readers,
// who read the count in each bin from a table and the markers and the band
// from the key beneath, which writes each of their figures as text: the
// table holds the bins alone, so no figure is read twice. Words about a bin
// light its bar, words about a marker its line and its entry in the key,
// words about the band the band, and words about one of its ends that end.
// The view does only the drawing sums: which bin a value falls in, where a
// mark sits, how tall a bar stands beside the tallest, and which edges the
// scale has room to write.

import { createComponentImplementation } from "@a2ui/react";
import type {
  InferredComponentApiSchemaType,
  ResolveA2uiProps,
} from "@a2ui/web_core";
import { writeFigure } from "@/lesson-plans/figures";
import { useLinkedAmount } from "../../linked-highlighting";
import type { ShownAs, Tone } from "../shared-schema";
import {
  asFigure,
  litTop,
  useWhatChanged,
  WrittenFigure,
} from "../shared-view";
import {
  type Bins,
  bandEnds,
  binName,
  edge,
  edgesShownAs,
  HistogramApi,
  lastEdge,
  type Off,
  offBins,
  typed,
} from "./api";

/**
 * Which bin a value falls in: the one whose lower edge is at or below it. A
 * value below the first bin is counted in the first, one past the last in
 * the last, and says which side it lies off.
 */
export function binOf(value: number, bins: Bins): { at: number; off?: Off } {
  const off = offBins(value, bins);
  if (off === "below") return { at: 0, off };
  if (off === "above") return { at: bins.bins - 1, off };
  // A hair's allowance, so a value on an edge that floating point holds just
  // below it still takes the bin above: 0.3 in bins a tenth wide. The last
  // bin takes the value at its own top edge.
  const at = Math.floor((value - bins.firstBinStart) / bins.binWidth + 1e-9);
  return { at: Math.min(Math.max(at, 0), bins.bins - 1) };
}

/**
 * The values counted into the bins, with how many lay off them and how many
 * have no figure, because their finance rule refused the amounts it was given.
 */
export function countInto(values: readonly unknown[], bins: Bins) {
  const counts = Array.from({ length: bins.bins }, () => 0);
  let below = 0;
  let above = 0;
  let refused = 0;
  for (const value of values) {
    const figure = asFigure(value);
    if (figure === undefined) {
      refused++;
      continue;
    }
    const { at, off } = binOf(figure, bins);
    counts[at]++;
    if (off === "below") below++;
    if (off === "above") above++;
  }
  return { counts, below, above, refused };
}

/**
 * Where an amount sits along the bins, from 0 at the first bin's start to 1
 * at the last bin's end, or which side of them it lies off. One a hair past
 * an end sits on it.
 */
export function placeOf(value: number, bins: Bins): number | Off {
  const off = offBins(value, bins);
  if (off) return off;
  const share =
    (value - bins.firstBinStart) / (lastEdge(bins) - bins.firstBinStart);
  return Math.min(Math.max(share, 0), 1);
}

/**
 * About how wide a figure is drawn, in ems of its type: a little over
 * Inter's widths at the scale's small size, where its tabular digits and its
 * minus take two thirds of an em, its comma and point a quarter and its
 * percent nine tenths. The fallback font, before Inter arrives, is narrower.
 */
export function figureRoom(figure: string) {
  let room = 0;
  for (const char of figure)
    room += char === "," || char === "." ? 0.3 : char === "%" ? 0.95 : 0.7;
  return room;
}

/**
 * The edges a scale writes beneath the bins, by their place from 0: the
 * first, the last, and every few between, counted from the anchor, the edge
 * at zero where the bins cross it. One nearer either end than every few is
 * left out, so the end figures, which stand inside the bins, keep room.
 */
export function edgesWritten(bins: number, every: number, anchor = 0) {
  const written = [0];
  for (let at = (anchor % every) + every; at <= bins - every; at += every)
    written.push(at);
  written.push(bins);
  return written;
}

/** The room kept between two figures of the scale, in ems. */
const apart = 0.75;

/**
 * The scale beneath the bins at each width of the plot: from each width, in
 * ems of the scale's figures, the edges it writes. The first figure stands
 * right of its edge and the last left of its own, inside the plot; each
 * between is centred on its edge. Each figure is given the room of the
 * widest, and a scale is written only from the width at which its figures
 * all stand apart. The narrowest writes the first and last alone; each wider
 * writes more.
 */
export function edgeScales(bins: number, room: number, anchor = 0) {
  const leftOf = (at: number) => (at === 0 ? 0 : at === bins ? room : room / 2);
  const rightOf = (at: number) =>
    at === 0 ? room : at === bins ? 0 : room / 2;
  const widthFor = (edges: number[]) =>
    Math.max(
      ...edges
        .slice(1)
        .map(
          (at, place) =>
            ((rightOf(edges[place]) + apart + leftOf(at)) * bins) /
            (at - edges[place]),
        ),
    );
  const ways = Array.from({ length: bins }, (_, place) => {
    const edges = edgesWritten(bins, bins - place, anchor);
    return { from: widthFor(edges), edges };
  }).toSorted((a, b) => a.from - b.from || b.edges.length - a.edges.length);
  const scales: { from: number; edges: number[] }[] = [];
  for (const way of ways) {
    if (way.edges.length > (scales.at(-1)?.edges.length ?? 0))
      scales.push(scales.length === 0 ? { ...way, from: 0 } : way);
  }
  return scales;
}

/**
 * The edge at zero, where the bins cross it, from which the scale counts the
 * edges it writes, so it writes zero wherever it has room for a figure a
 * step from each end; otherwise the first.
 */
function zeroEdge(bins: Bins) {
  const at = Math.round(-bins.firstBinStart / bins.binWidth);
  const onZero = Math.abs(edge(bins, at)) <= 1e-9 * bins.binWidth;
  return at > 0 && at < bins.bins && onZero ? at : 0;
}

/** The scale's figures are written small: 0.75rem. */
const edgeType = 0.75;

/** A count smaller than 9 pixels is left off its bar: 0.5625rem. */
const smallestCount = 0.5625;

const rem = (size: number) => `${Math.ceil(size * 1000) / 1000}rem`;

/**
 * The rules for one histogram's figure that write each scale from the width
 * of the pane where it fits, and leave the counts off the bars where they
 * would be too small to read: the table and a lit bar still carry them.
 */
function scaleRules(
  scale: string,
  scales: ReturnType<typeof edgeScales>,
  countsFrom: number,
) {
  const within = `[data-scale="${scale}"]`;
  const show = (edges: number[]) =>
    `${within} [data-edge] { display: none; } ${edges.map((at) => `${within} [data-edge="${at}"]`).join(", ")} { display: block; }`;
  return [
    ...scales.map(({ from, edges }) =>
      from === 0
        ? show(edges)
        : `@container (min-width: ${rem(from * edgeType)}) { ${show(edges)} }`,
    ),
    `@container (max-width: ${rem(countsFrom)}) { ${within} [data-count] { display: none; } }`,
  ].join("\n");
}

/**
 * The first marker's colour and line, then the second's: each has a line of
 * its own as well as a colour, so the two tell apart without their colours.
 */
const markerLooks = [
  { tone: "royal", line: "solid" },
  { tone: "green", line: "dashed" },
] as const satisfies readonly { tone: Tone; line: string }[];

type Look = (typeof markerLooks)[number];

/**
 * When the figures move, the bars grow and the marks slide to their new
 * places, unless the Student prefers reduced motion, when they stand there at
 * once. Every amount's own rule fades only its opacity, and outranks a
 * utility class, so these name it too, to outrank it in turn.
 */
const movement = `@media (prefers-reduced-motion: no-preference) {
  [data-amount].histogram-bar { transition: height 200ms, opacity 140ms; }
  [data-amount].histogram-moves { transition: left 200ms, opacity 140ms; }
  [data-amount].histogram-band { transition: left 200ms, width 200ms, opacity 140ms; }
}`;

const percent = (share: number) => `${share * 100}%`;

/** A share of the bins, kept on them. */
const onBins = (place: number | Off) =>
  place === "below" ? 0 : place === "above" ? 1 : place;

/** One bin: its bar, with its count above it, lit by words about the bin. */
function Bar({
  name,
  at,
  bins,
  count,
  tallest,
  countSize,
  changed,
}: {
  name: string;
  at: number;
  bins: number;
  count: unknown;
  tallest: number;
  countSize: string;
  changed?: boolean;
}) {
  const linked = useLinkedAmount(name);
  const asTyped = useLinkedAmount(typed(name));
  const figure = asFigure(count);
  const height = figure === undefined ? 0 : Math.max(figure, 0) / tallest;
  return (
    <div
      data-bar=""
      data-amount=""
      data-lit={linked["data-lit"] || asTyped["data-lit"]}
      data-link-lit={linked["data-link-lit"] || asTyped["data-link-lit"]}
      className={`absolute bottom-0 rounded-t-xs bg-(--color-edge) histogram-bar ${litTop}`}
      style={{
        left: `calc(${percent(at / bins)} + 1px)`,
        width: `calc(${percent(1 / bins)} - 2px)`,
        height: percent(height),
      }}
    >
      {figure !== 0 && (
        <span
          data-count=""
          data-changed={changed || undefined}
          className="absolute bottom-full left-1/2 z-10 mb-0.5 -translate-x-1/2 rounded-xs bg-card px-px leading-none whitespace-nowrap text-muted-foreground tabular-nums data-changed:font-bold data-changed:text-foreground"
          style={{ fontSize: countSize }}
        >
          {figure === undefined ? "—" : writeFigure(figure)}
        </span>
      )}
    </div>
  );
}

/** A marker's line across the bins, where its figure stands on them. */
function MarkerLine({
  label,
  amount,
  look,
  bins,
}: {
  label: string;
  amount: unknown;
  look: Look;
  bins: Bins;
}) {
  const linked = useLinkedAmount(label, look.tone);
  const figure = asFigure(amount);
  const place = figure === undefined ? undefined : placeOf(figure, bins);
  if (typeof place !== "number") return null;
  return (
    <div
      {...linked}
      data-marker={label}
      className="absolute -top-4 bottom-0 w-0 -translate-x-1/2 border-l-[3px] data-lit:z-20 histogram-moves"
      style={{
        left: percent(place),
        borderLeftStyle: look.line,
        borderLeftColor: `var(--tone-${look.tone})`,
      }}
    />
  );
}

/** A marker's entry in the key: its line, its name and its figure. */
function MarkerEntry({
  label,
  amount,
  look,
  bins,
  shownAs,
}: {
  label: string;
  amount: unknown;
  look: Look;
  bins: Bins;
  shownAs: ShownAs;
}) {
  const linked = useLinkedAmount(label, look.tone);
  const figure = asFigure(amount);
  const place = figure === undefined ? undefined : placeOf(figure, bins);
  return (
    <li className="flex min-w-0 items-baseline gap-1.5">
      <span
        aria-hidden="true"
        className="h-3 w-0 shrink-0 self-center border-l-[3px]"
        style={{
          borderLeftStyle: look.line,
          borderLeftColor: `var(--tone-${look.tone})`,
        }}
      />
      <span {...linked} className="min-w-0 rounded-xs wrap-break-word">
        {label}{" "}
        <span className="font-semibold tabular-nums">
          <WrittenFigure value={amount} shownAs={shownAs} />
        </span>
        {typeof place === "string" && (
          <span className="text-muted-foreground">, {place} the bins</span>
        )}
      </span>
    </li>
  );
}

/** The band's two ends as figures, lowest first, where both have one. */
function bandSpan(low: unknown, high: unknown) {
  const from = asFigure(low);
  const to = asFigure(high);
  if (from === undefined || to === undefined) return undefined;
  return {
    from: Math.min(from, to),
    to: Math.max(from, to),
    turned: from > to,
  };
}

/** Whether a band lies wholly off the bins, below them or above. */
const whollyOff = (span: { from: number; to: number }, bins: Bins) =>
  offBins(span.to, bins) === "below" || offBins(span.from, bins) === "above";

/**
 * The band shaded across the bins between its ends, kept to the bins, and an
 * edge at each end, lit by words about that end. The edges stand beside the
 * shade rather than in it, so a lit edge is never dimmed with it.
 */
function BandShade({
  label,
  low,
  high,
  bins,
}: {
  label: string;
  low: unknown;
  high: unknown;
  bins: Bins;
}) {
  const linked = useLinkedAmount(label);
  const [lowName, highName] = bandEnds(label);
  const lowEnd = useLinkedAmount(lowName);
  const highEnd = useLinkedAmount(highName);
  const span = bandSpan(low, high);
  if (!span || whollyOff(span, bins)) return null;
  const left = onBins(placeOf(span.from, bins));
  const right = onBins(placeOf(span.to, bins));
  // Should the model give the ends the wrong way round, each still lights
  // the edge it stands at.
  const edges = span.turned ? [highEnd, lowEnd] : [lowEnd, highEnd];
  return (
    <>
      <div
        {...linked}
        data-band=""
        className="absolute -top-1 bottom-0 min-w-0.5 bg-(--color-wash-strong) histogram-band"
        style={{ left: percent(left), width: percent(right - left) }}
      >
        <span className="absolute inset-x-0 bottom-0 h-1 bg-muted-foreground" />
      </div>
      {[left, right].map((place, side) => (
        <span
          key={side === 0 ? "low" : "high"}
          {...edges[side]}
          data-band-end={side === 0 ? "low" : "high"}
          className="absolute -top-1 bottom-0 w-0 border-l border-dashed border-muted-foreground histogram-moves"
          style={{ left: percent(place) }}
        />
      ))}
    </>
  );
}

/** The band's entry in the key: its name, and the figures it runs between. */
function BandEntry({
  label,
  low,
  high,
  bins,
  shownAs,
}: {
  label: string;
  low: unknown;
  high: unknown;
  bins: Bins;
  shownAs: ShownAs;
}) {
  const linked = useLinkedAmount(label);
  const [lowName, highName] = bandEnds(label);
  const lowEnd = useLinkedAmount(lowName);
  const highEnd = useLinkedAmount(highName);
  const span = bandSpan(low, high);
  const off = span && {
    wholly: whollyOff(span, bins),
    partly:
      offBins(span.from, bins) !== undefined ||
      offBins(span.to, bins) !== undefined,
  };
  return (
    <li className="flex min-w-0 items-baseline gap-1.5">
      <span
        aria-hidden="true"
        className="h-3 w-4 shrink-0 self-center border-b-4 border-muted-foreground bg-(--color-wash-strong)"
      />
      <span className="min-w-0 wrap-break-word">
        <span {...linked} className="rounded-xs">
          {label}
        </span>
        :{" "}
        <span {...lowEnd} className="rounded-xs font-semibold tabular-nums">
          <WrittenFigure value={low} shownAs={shownAs} />
        </span>{" "}
        to{" "}
        <span {...highEnd} className="rounded-xs font-semibold tabular-nums">
          <WrittenFigure value={high} shownAs={shownAs} />
        </span>
        {off?.partly && (
          <span className="text-muted-foreground">
            , {off.wholly ? "off" : "partly off"} the bins
          </span>
        )}
      </span>
    </li>
  );
}

/**
 * The figures of the edges beneath the bins. Each is drawn, and the figure's
 * rules show those of the scale that fits the pane: fewer where it is narrow.
 */
function Edges({ bins, shownAs }: { bins: Bins; shownAs: ShownAs }) {
  return (
    <div className="relative h-4 text-xs text-muted-foreground tabular-nums">
      {Array.from({ length: bins.bins + 1 }, (_, at) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: an edge is its place
          key={at}
          data-edge={at}
          className={`absolute top-0.5 whitespace-nowrap ${
            at === 0
              ? ""
              : at === bins.bins
                ? "-translate-x-full"
                : "-translate-x-1/2"
          }`}
          style={{ left: percent(at / bins.bins) }}
        >
          {writeFigure(edge(bins, at), shownAs)}
        </span>
      ))}
    </div>
  );
}

const howMany = (count: number) =>
  count === 1 ? "1 value" : `${count} values`;

/** What the bars cannot show: values off the bins, and values with no figure. */
function notesOn(
  { below, above, refused }: { below: number; above: number; refused: number },
  bins: Bins,
  edgeWritten: ShownAs,
) {
  const notes: string[] = [];
  const is = (count: number) => (count === 1 ? "is" : "are");
  if (below > 0)
    notes.push(
      `${howMany(below)} below ${writeFigure(bins.firstBinStart, edgeWritten)} ${is(below)} counted in the first bin.`,
    );
  if (above > 0)
    notes.push(
      `${howMany(above)} past ${writeFigure(lastEdge(bins), edgeWritten)} ${is(above)} counted in the last bin.`,
    );
  if (refused > 0)
    notes.push(
      `${howMany(refused)} ${refused === 1 ? "has" : "have"} no figure, as a finance rule refused the amounts it was given, and ${is(refused)} not counted.`,
    );
  return notes;
}

/** A Histogram's properties, with each amount worked out to its figure. */
export type HistogramProps = ResolveA2uiProps<
  InferredComponentApiSchemaType<typeof HistogramApi>
>;

/** The histogram drawn from its properties, its amounts worked out. */
export function HistogramFigure({ props }: { props: HistogramProps }) {
  const { label, counted, shownAs, markers = [], spread } = props;
  const bins: Bins = {
    firstBinStart: props.firstBinStart,
    binWidth: props.binWidth,
    bins: props.bins,
  };
  const values = props.values as unknown[] | undefined;
  const given = props.counts as unknown[] | undefined;
  const counting = values
    ? countInto(values, bins)
    : {
        counts: Array.from({ length: bins.bins }, (_, at) => given?.[at]),
        below: 0,
        above: 0,
        refused: 0,
      };
  const counts = counting.counts.map(asFigure);
  const changed = useWhatChanged(counts);
  const tallest = Math.max(1, ...counts.map((count) => count ?? 0));
  const names = Array.from({ length: bins.bins }, (_, at) =>
    binName(bins, at, shownAs),
  );
  const edgeWritten = edgesShownAs(bins, shownAs);

  // Each edge is given the room of the widest, and the scale writes as many
  // as stand apart at the pane's width.
  const room = Math.max(
    ...Array.from({ length: bins.bins + 1 }, (_, at) =>
      figureRoom(writeFigure(edge(bins, at), edgeWritten)),
    ),
  );
  const anchor = zeroEdge(bins);

  // A count's figure shrinks in a narrow pane, so the widest fits its bar,
  // down to the smallest that reads; below that it is left off.
  const digits = Math.max(
    1,
    ...counts.map((count) =>
      count === undefined ? 1 : figureRoom(writeFigure(count)),
    ),
  );
  const perPane = 100 / (bins.bins * (digits + 0.4));
  const countSize = `max(${smallestCount}rem, min(0.75rem, ${perPane}cqi))`;
  const scale = `${bins.bins}-${anchor}-${room.toFixed(2)}-${digits.toFixed(2)}`;

  return (
    <figure
      data-scale={scale}
      className="@container m-0 flex min-w-0 flex-col gap-1 text-sm leading-tight"
    >
      <style href="histogram-movement" precedence="default">
        {movement}
      </style>
      <style href={`histogram-scale-${scale}`} precedence="default">
        {scaleRules(
          scale,
          edgeScales(bins.bins, room, anchor),
          (smallestCount * 100) / perPane,
        )}
      </style>
      <figcaption className="text-muted-foreground">{label}</figcaption>
      <div aria-hidden="true" className="flex flex-col">
        <span className="text-xs text-muted-foreground">{counted}</span>
        <div className="relative mt-4 h-32 border-b border-muted-foreground">
          {spread && (
            <BandShade
              label={spread.label}
              low={spread.low}
              high={spread.high}
              bins={bins}
            />
          )}
          {names.map((name, at) => (
            <Bar
              key={name}
              name={name}
              at={at}
              bins={bins.bins}
              count={counting.counts[at]}
              tallest={tallest}
              countSize={countSize}
              changed={changed?.[at]}
            />
          ))}
          {markers.map((marker, at) => (
            <MarkerLine
              key={marker.label}
              label={marker.label}
              amount={marker.amount}
              look={markerLooks[at % markerLooks.length]}
              bins={bins}
            />
          ))}
          {counts.every((count) => !count) && (
            <span className="absolute inset-0 grid place-items-center text-muted-foreground">
              Nothing counted
            </span>
          )}
        </div>
        <Edges bins={bins} shownAs={edgeWritten} />
      </div>
      <table className="sr-only">
        <caption>{label}: how many in each bin</caption>
        <thead>
          <tr>
            <th scope="col">Bin</th>
            <th scope="col">{counted}</th>
          </tr>
        </thead>
        <tbody>
          {names.map((name, at) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>
                <WrittenFigure value={counting.counts[at]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {(markers.length > 0 || spread) && (
        <ul className="flex flex-wrap gap-x-4 gap-y-0.5 pt-1">
          {markers.map((marker, at) => (
            <MarkerEntry
              key={marker.label}
              label={marker.label}
              amount={marker.amount}
              look={markerLooks[at % markerLooks.length]}
              bins={bins}
              shownAs={shownAs}
            />
          ))}
          {spread && (
            <BandEntry
              label={spread.label}
              low={spread.low}
              high={spread.high}
              bins={bins}
              shownAs={shownAs}
            />
          )}
        </ul>
      )}
      {notesOn(counting, bins, edgeWritten).map((note) => (
        <p key={note} className="text-xs text-muted-foreground">
          {note}
        </p>
      ))}
    </figure>
  );
}

export const HistogramView = createComponentImplementation(
  HistogramApi,
  HistogramFigure,
);
