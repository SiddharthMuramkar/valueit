import { type RefObject, useRef } from "react";
import { useBlockDrag } from "../../motion/useBlockDrag";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { registry } from "../../registry";
import { formatAmount } from "../../sums/format";
import type {
  Grip,
  KindModule,
  KindProps,
  MovedBy,
  StepDownPicture,
  StepLine,
  Values,
  WidgetId,
} from "../../types";
import { words } from "../../words";
import styles from "./StepDown.module.css";

const y = words["year-step-down"];

/** One line laid on the scale: where its bar starts and how long it is. */
export type LaidLine = {
  line: StepLine;
  /** Its near edge from zero, as a fraction of the scale; below zero, negative. */
  o: number;
  v: number;
  /** A profit line below zero: drawn as a hole, never in a profit colour. */
  loss: boolean;
  /** The figure as written. */
  text: string;
  /** No tax on a loss: the figure says so and takes the change column too. */
  wide: boolean;
};

/**
 * Sales and every profit line run from zero; each cost hangs back from where
 * the line above it ended, so the cascade reads down like the statement.
 */
export function layLines(
  picture: StepDownPicture,
  span: number,
): readonly LaidLine[] {
  let left = 0;
  let lastResult = 0;
  return picture.lines.map((line) => {
    if (line.role === "cost") {
      const end = left - line.value;
      const laid = {
        line,
        o: Math.min(end, left) / span,
        v: Math.abs(line.value) / span,
        loss: false,
        text: formatAmount(line.value),
        wide: false,
      };
      left = end;
      return { ...laid, ...noTax(line, lastResult) };
    }
    left = line.value;
    if (line.role === "result") lastResult = line.value;
    return {
      line,
      o: Math.min(line.value, 0) / span,
      v: Math.abs(line.value) / span,
      loss: line.role === "result" && line.value < 0,
      text: formatAmount(line.value),
      wide: false,
    };
  });
}

/** Tax on a loss is nothing, and the figure says why. */
function noTax(line: StepLine, before: number) {
  return line.key.endsWith("tax") && line.value === 0 && before < 0
    ? { text: y.noTax, wide: true }
    : {};
}

/** How much each line moved at the last change, kept until the next one. */
function useDeltas(lines: readonly StepLine[]): ReadonlyMap<string, number> {
  const memo = useRef<{
    values: ReadonlyMap<string, number>;
    deltas: ReadonlyMap<string, number>;
  } | null>(null);
  const now = new Map(lines.map((line) => [line.key, line.value]));
  const was = memo.current;
  if (!was) {
    memo.current = { values: now, deltas: new Map() };
  } else if ([...now].some(([key, value]) => was.values.get(key) !== value)) {
    memo.current = {
      values: now,
      deltas: new Map(
        [...now].map(([key, value]) => [
          key,
          value - (was.values.get(key) ?? value),
        ]),
      ),
    };
  }
  return memo.current?.deltas ?? new Map();
}

/**
 * The scale the controls on show can reach: every corner of their ranges,
 * the rest held where they are. With every control on show, the def's own.
 */
export function reachOf(
  id: WidgetId,
  grips: Readonly<Record<string, Grip>>,
  values: Values,
  whole: { max: number; min: number },
): { max: number; min: number } {
  const def = registry[id];
  const shown = [
    ...new Map(
      Object.values(grips).map(({ control }) => [control.key, control]),
    ).values(),
  ];
  if (shown.length === 0 || shown.length >= def.controls.length) return whole;
  let corners: Values[] = [
    { ...values, ...Object.fromEntries(shown.map((c) => [c.key, c.start])) },
  ];
  for (const control of shown) {
    corners = corners.flatMap((each) => [
      { ...each, [control.key]: control.min },
      { ...each, [control.key]: control.max },
    ]);
  }
  let max = 0;
  let min = 0;
  for (const each of corners) {
    const picture = def.model(each);
    if (picture.kind !== "step-down") return whole;
    for (const { o, v } of layLines(picture, 1)) {
      max = Math.max(max, o + v);
      min = Math.min(min, o);
    }
  }
  return max > 0 ? { max, min } : whole;
}

type Shared = {
  span: number;
  grips: Readonly<Record<string, Grip>>;
  values: Values;
  set: (key: string, value: number, by: MovedBy) => void;
};

/**
 * The cart's year as the statement reads it: eleven lines lying down on one
 * scale, sales at the top and each cost taking a layer off what is left,
 * hanging from where the line above ended. Each bar is flat, 28px tall,
 * rounded at its free end. The line that just changed says by how much; the
 * profit lines it did not touch say "unchanged". A profit line below zero is
 * a hole named "Loss".
 */
export function StepDownDrawing({
  id,
  picture,
  scale: given,
  lit,
  changed,
  grips,
  values,
  set,
  lastBy,
  build,
  lay,
}: KindProps<"step-down">) {
  const stageRef = useRef<HTMLDivElement>(null);
  const scale = reachOf(id, grips, values, given);
  const span = scale.max - scale.min;
  const floor = (0 - scale.min) / span;
  const laid = layLines(picture, span);
  const deltas = useDeltas(picture.lines);
  const moved = changed.size > 0;

  const targets: Record<string, Record<`--${string}`, number>> = {
    "": { "--floor": floor },
  };
  for (const { line, o, v } of laid) {
    targets[line.key] = { "--o": o, "--v": v };
    if (line.role === "cost") targets[`drop:${line.key}`] = { "--x": o + v };
  }
  useSpringVars(stageRef, targets satisfies SpringTargets, { by: lastBy });

  const changeOf = (line: StepLine): string => {
    if (!moved) return "";
    if (changed.has(line.key)) {
      const delta = deltas.get(line.key) ?? 0;
      return delta === 0
        ? ""
        : y.changed
            .replace("{arrow}", delta > 0 ? "↑" : "↓")
            .replace("{change}", formatAmount(Math.abs(delta)));
    }
    return line.role === "result" ? words.unchanged : "";
  };

  const shared: Shared = { span, grips, values, set };
  return (
    <div className={styles.picture} data-lay={lay} data-build={build}>
      {picture.date ? <p className={styles.date}>{picture.date}</p> : null}
      <div
        ref={stageRef}
        className={styles.stage}
        aria-hidden="true"
        data-lit={lit.size > 0 || undefined}
        style={vars({ "--floor": floor, "--count": laid.length })}
      >
        {laid.map((each) => (
          <Row
            key={each.line.key}
            laid={each}
            lit={lit.has(each.line.key)}
            changed={moved && changed.has(each.line.key)}
            dim={moved && !changed.has(each.line.key)}
            change={changeOf(each.line)}
            shared={shared}
          />
        ))}
      </div>
      <div className={styles.told}>
        <table>
          <thead>
            <tr>
              <th scope="col">{y.columns.line}</th>
              <th scope="col">{y.columns.amount}</th>
              <th scope="col">{y.columns.change}</th>
            </tr>
          </thead>
          <tbody>
            {laid.map(({ line, text, loss }) => (
              <tr key={line.key}>
                <th scope="row">{line.name}</th>
                <td>{loss ? `${text} ${y.loss}` : text}</td>
                <td>{changeOf(line)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const operator: Record<StepLine["role"], string> = {
  start: "",
  cost: "−",
  result: "=",
};

function Row({
  laid,
  lit,
  changed,
  dim,
  change,
  shared,
}: {
  laid: LaidLine;
  lit: boolean;
  changed: boolean;
  dim: boolean;
  change: string;
  shared: Shared;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { line } = laid;
  return (
    <div
      className={styles.row}
      data-role={line.role}
      data-series={line.series}
      data-loss={laid.loss || undefined}
      data-changed={changed || undefined}
      data-dim={dim || undefined}
      data-lit={lit || undefined}
    >
      <span className={styles.operator}>{operator[line.role]}</span>
      <span className={styles.label}>
        <span className={styles.name}>{line.name}</span>
        {line.note ? <span className={styles.note}>{line.note}</span> : null}
      </span>
      <div ref={trackRef} className={styles.track}>
        <Bar laid={laid} trackRef={trackRef} shared={shared} />
        {line.role === "cost" ? (
          <span
            className={styles.drop}
            data-spring={`drop:${line.key}`}
            style={vars({ "--x": laid.o + laid.v })}
          />
        ) : null}
      </div>
      <span className={styles.amount} data-wide={laid.wide || undefined}>
        {laid.text}
        {laid.loss ? <span className={styles.lossWord}>{y.loss}</span> : null}
      </span>
      {laid.wide ? null : <span className={styles.change}>{change}</span>}
    </div>
  );
}

function Bar({
  laid,
  trackRef,
  shared,
}: {
  laid: LaidLine;
  trackRef: RefObject<HTMLDivElement | null>;
  shared: Shared;
}) {
  const { line } = laid;
  const found = line.role === "result" ? undefined : shared.grips[line.key];
  // A cost grows to the left: pulling its end left raises it.
  const grip =
    found && line.role === "cost" ? { ...found, gain: -found.gain } : found;
  const drag = useBlockDrag({
    grip,
    value: grip ? shared.values[grip.control.key] : 0,
    span: shared.span,
    wellRef: trackRef,
    onMove: (value) => {
      if (grip) shared.set(grip.control.key, value, "student");
    },
  });
  return (
    <div
      ref={drag.ref}
      {...drag.props}
      className={styles.bar}
      data-spring={line.key}
      data-empty={laid.v === 0 || undefined}
      data-held={drag.held || undefined}
      style={vars({ "--o": laid.o, "--v": laid.v })}
    >
      {laid.loss ? <span className={styles.plate}>−</span> : null}
      {grip ? <span className={styles.grip} /> : null}
    </div>
  );
}

export const stepDown: KindModule<"step-down"> = {
  Picture: StepDownDrawing,
  headlines: (picture) =>
    picture.lines
      .filter((line) => line.role === "result")
      .map((line) => ({ name: line.name, value: line.value })),
};
