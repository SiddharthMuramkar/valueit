import { type ReactNode, type RefObject, useRef } from "react";
import { useBlockDrag } from "../../motion/useBlockDrag";
import { vars } from "../../parts/vars";
import { formatAmount } from "../../sums/format";
import type {
  Amount,
  BuildPhase,
  Grip,
  MovedBy,
  Stack,
  StacksPicture,
  Values,
} from "../../types";
import styles from "./Floor.module.css";

// Solid blocks on one scale, shared by the switch, the side-by-side and the
// bridge. Every position is a fraction of the shown scale, carried by custom
// properties: --floor on the drawing, --o (near edge from the floor) and --v
// (size) on each block, --top on each head.

/** The part of the scale a drawing shows. */
export type Frame = { max: number; min: number };

/** One amount laid on the frame. A hole is a negative amount. */
export type Laid = { key: string; o: number; v: number; hole: boolean };

/**
 * Lays signed parts as the kit's rule 1 says: negatives sink the base and are
 * holes, hanging one under another from zero; positives stack from the sunk
 * base, keeping their full size, so the top is always the total.
 */
export function layStack(
  amounts: readonly { key: string; value: number }[],
  frame: Frame,
): { parts: Laid[]; top: number } {
  const span = frame.max - frame.min;
  let up = amounts.reduce((sum, each) => sum + Math.min(each.value, 0), 0);
  let down = 0;
  const parts = amounts.map(({ key, value }) => {
    if (value < 0) {
      down += value;
      return { key, o: down / span, v: -value / span, hole: true };
    }
    const o = up;
    up += value;
    return { key, o: o / span, v: value / span, hole: false };
  });
  return { parts, top: up / span };
}

/** Where the floor sits, as a fraction of the frame from its bottom. */
export function floorOf(frame: Frame): number {
  return (0 - frame.min) / (frame.max - frame.min);
}

/**
 * Which block is a stack's free end, where its corners are rounded: the last
 * one, from the floor, that has a size. -1 when none has.
 */
export function freeEnd(amounts: readonly { value: number }[]): number {
  return amounts.findLastIndex((amount) => amount.value > 0);
}

/** A head rides over its stack, and over any dashed outline standing taller. */
function headOver(
  stack: Stack,
  top: number,
  frame: Frame,
  was?: Readonly<Record<string, number>>,
): number {
  if (!was) return top;
  const before = layStack(
    stack.amounts.map((each) => ({
      key: each.key,
      value: was[each.key] ?? each.value,
    })),
    frame,
  );
  return Math.max(top, before.top);
}

/** Every block's and head's place, for the springs. */
export function sheetTargets(
  picture: StacksPicture,
  frame: Frame,
  headsAtTop = false,
  was?: Readonly<Record<string, number>>,
): Record<string, Record<`--${string}`, number>> {
  const targets: Record<string, Record<`--${string}`, number>> = {};
  const pinned = frame.max / (frame.max - frame.min);
  for (const [index, stack] of picture.stacks.entries()) {
    const laid = layStack(stack.amounts, frame);
    const top = headsAtTop ? pinned : headOver(stack, laid.top, frame, was);
    targets[`head:${stack.key}`] = { "--top": top };
    if (index === 0) targets[`equals:${stack.key}`] = { "--top": top };
    for (const part of laid.parts) {
      targets[part.key] = { "--o": part.o, "--v": part.v };
    }
  }
  return targets;
}

export type BlockProps = {
  amount: Amount;
  part: Laid;
  /** The words on the face; the amount's name by default. */
  face?: string;
  /** A note under the name: its group, or the words for a hole. */
  note?: string;
  lit: boolean;
  /** The amount is a guess, such as today's estimate: its free end is dashed. */
  guess?: boolean;
  /** The free end of its stack: its corners are rounded there. */
  end?: boolean;
  grip?: Grip;
  values: Values;
  span: number;
  wellRef: RefObject<HTMLElement | null>;
  set: (key: string, value: number, by: MovedBy) => void;
  className?: string;
  children?: ReactNode;
};

/** One flat block, a face with its edge, or a hole. */
export function Block({
  amount,
  part,
  face,
  note,
  lit,
  guess,
  end,
  grip,
  values,
  span,
  wellRef,
  set,
  className,
  children,
}: BlockProps) {
  const drag = useBlockDrag({
    grip,
    value: grip ? values[grip.control.key] : 0,
    span,
    wellRef,
    onMove: (value) => {
      if (grip) set(grip.control.key, value, "student");
    },
  });
  return (
    <div
      ref={drag.ref}
      {...drag.props}
      className={className ? `${styles.block} ${className}` : styles.block}
      data-spring={amount.key}
      data-series={amount.series}
      data-hole={part.hole || undefined}
      data-empty={amount.value === 0 || undefined}
      data-end={end || undefined}
      data-lit={lit || undefined}
      data-held={drag.held || undefined}
      data-guess={guess || undefined}
      style={vars({ "--o": part.o, "--v": part.v })}
    >
      <div className={styles.face}>
        <span className={styles.label}>
          <span className={styles.name}>{face ?? amount.name}</span>
          {note ? <span className={styles.note}>{note}</span> : null}
        </span>
      </div>
      {grip ? <span className={styles.grip} /> : null}
      {children}
    </div>
  );
}

/** A face's words split at its first comma: the name, then a short note. */
function splitFace(face: string | undefined): [string?, string?] {
  if (face === undefined) return [];
  const at = face.indexOf(", ");
  return at < 0 ? [face] : [face.slice(0, at), face.slice(at + 2)];
}

/** A dashed outline where an amount stood, or would stand. */
export function Ghost({ o, v }: { o: number; v: number }) {
  return <span className={styles.ghost} style={vars({ "--o": o, "--v": v })} />;
}

export type SheetProps = {
  picture: StacksPicture;
  frame: Frame;
  lit: ReadonlySet<string>;
  grips: Readonly<Record<string, Grip>>;
  values: Values;
  set: (key: string, value: number, by: MovedBy) => void;
  build: BuildPhase;
  /** Draw the head totals; when false, `instead` stands in their place. */
  totals?: boolean;
  instead?: string;
  /** Words on a face in place of the amount's name, by amount key. */
  faces?: Readonly<Record<string, string>>;
  /** Amounts whose lit top is dashed, as a guess. */
  guesses?: ReadonlySet<string>;
  /** Where some amounts stood at the other setting, drawn dashed. */
  was?: Readonly<Record<string, number>>;
  /** Dashed ticks from a block's base, such as a buyer's price. */
  ticks?: readonly { on: string; value: number }[];
  /** Hold the heads at the top of the scale, clear of ticks above a stack. */
  headsAtTop?: boolean;
  /** Faces carry their names only; groups and amounts stay in the Ledger. */
  namesOnly?: boolean;
};

/**
 * One balance sheet: two stacks on the floor with "=" between, heads riding
 * their tops. Lying down, two bars with their heads before them.
 */
export function Sheet({
  picture,
  frame,
  lit,
  grips,
  values,
  set,
  build,
  totals = true,
  instead,
  faces,
  guesses,
  was,
  ticks,
  headsAtTop = false,
  namesOnly = false,
}: SheetProps) {
  const span = frame.max - frame.min;
  const laid = picture.stacks.map((stack) => {
    const each = layStack(stack.amounts, frame);
    const head = headsAtTop
      ? frame.max / span
      : headOver(stack, each.top, frame, was);
    return { stack, ...each, head };
  });
  const level = laid[0]?.head ?? 0;
  return (
    <div className={styles.sheet} data-build={build}>
      {laid.map(({ stack, parts, head }, index) => (
        <StackColumn
          key={stack.key}
          stack={stack}
          parts={parts}
          top={head}
          side={index === 0 ? "end" : "start"}
          equalsBefore={index === 1 && picture.equal}
          frame={frame}
          span={span}
          lit={lit}
          grips={grips}
          values={values}
          set={set}
          totals={totals}
          instead={instead}
          faces={faces}
          guesses={guesses}
          was={was}
          ticks={ticks}
          namesOnly={namesOnly}
        />
      ))}
      {picture.equal && laid.length === 2 ? (
        <span
          className={styles.equals}
          data-spring={`equals:${laid[0]?.stack.key}`}
          style={vars({ "--top": level })}
        >
          <span className={styles.equalsMark}>=</span>
        </span>
      ) : null}
    </div>
  );
}

type ColumnProps = Omit<SheetProps, "picture" | "build"> & {
  stack: Stack;
  parts: Laid[];
  top: number;
  side: "start" | "end";
  equalsBefore: boolean;
  span: number;
};

function StackColumn({
  stack,
  parts,
  top,
  side,
  equalsBefore,
  frame,
  span,
  lit,
  grips,
  values,
  set,
  totals = true,
  instead,
  faces,
  guesses,
  was,
  ticks,
  namesOnly = false,
}: ColumnProps) {
  const wellRef = useRef<HTMLDivElement>(null);
  const end = freeEnd(stack.amounts);
  const ghosts = was
    ? layStack(
        stack.amounts.map((each) => ({
          key: each.key,
          value: was[each.key] ?? each.value,
        })),
        frame,
      ).parts.filter((part) => part.key in was)
    : [];
  return (
    <div className={styles.column} data-side={side}>
      <div
        className={styles.head}
        data-spring={`head:${stack.key}`}
        style={vars({ "--top": top })}
      >
        {equalsBefore ? (
          <span className={styles.headEquals} aria-hidden="true">
            =
          </span>
        ) : null}
        <span className={styles.stackName}>{stack.name}</span>
        {totals ? (
          <strong className={styles.total}>{formatAmount(stack.total)}</strong>
        ) : (
          <span className={styles.instead}>{instead}</span>
        )}
      </div>
      <div ref={wellRef} className={styles.well}>
        {ghosts.map((ghost) => (
          <Ghost key={ghost.key} o={ghost.o} v={ghost.v} />
        ))}
        {stack.amounts.map((amount, index) => {
          const part = parts[index];
          // "Coffee machine, today's estimate": the name keeps the face's two
          // lines and the rest takes the note's place, so neither is clipped.
          const [faceName, faceNote] = splitFace(faces?.[amount.key]);
          return (
            <Block
              key={amount.key}
              amount={amount}
              part={part}
              face={part.hole ? (amount.belowZero ?? amount.name) : faceName}
              note={
                part.hole || namesOnly ? undefined : (faceNote ?? amount.group)
              }
              lit={lit.has(amount.key)}
              guess={guesses?.has(amount.key)}
              end={index === end}
              grip={grips[amount.key]}
              values={values}
              span={span}
              wellRef={wellRef}
              set={set}
            />
          );
        })}
        {(ticks ?? []).flatMap((tick) => {
          const index = stack.amounts.findIndex((each) => each.key === tick.on);
          if (index < 0) return [];
          return [
            <span
              key={tick.on}
              className={styles.tick}
              data-spring={`tick:${tick.on}`}
              style={vars({ "--o": parts[index].o, "--v": tick.value / span })}
            >
              <span className={styles.offer}>{formatAmount(tick.value)}</span>
            </span>,
          ];
        })}
      </div>
    </div>
  );
}
