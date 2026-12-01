import { Fragment, type RefObject, useRef } from "react";
import { Count } from "../../motion/Count";
import { useBlockDrag } from "../../motion/useBlockDrag";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import {
  formatAmount,
  formatIn,
  formatSigned,
  unitWord,
} from "../../sums/format";
import type {
  Amount,
  Grip,
  KindModule,
  KindProps,
  LedgerGroup,
  MovedBy,
  Stack,
  StacksPicture,
  Unit,
  Values,
} from "../../types";
import { words } from "../../words";
import { floorOf, type LaidStack, layStack, type Placed } from "./layout";
import { BarRules, LyingScale, StandingScale } from "./Scale";
import styles from "./Stacks.module.css";

type Shared = {
  scale: { max: number; min: number };
  span: number;
  unit: Unit;
  lit: ReadonlySet<string>;
  grips: Readonly<Record<string, Grip>>;
  values: Values;
  set: (key: string, value: number, by: MovedBy) => void;
  /** Faces carry names: amounts are read off the rules and the ledger. */
  ledgered: boolean;
  /** Who moved the Widget last: the Chatbot's moves count the totals. */
  lastBy: MovedBy | null;
};

/** Where a hole stands beside its stack: on the side towards the "=". */
type Side = "start" | "end";

/**
 * Stacks of blocks on one scale, standing on one floor: each block a flat
 * face with a hairline edge, named; a total over each stack; an equals mark
 * between two that balance. A negative amount is a hole beside the sunk
 * base, never a solid block. Below 30rem of the Widget's box, or when laid
 * flat, the stacks lie down as bars on the same scale.
 *
 * Where the faces carry names and the Ledger the figures (two stacks that
 * balance), the picture is read off its scale (§7.3): rules at a few round
 * amounts, each printed, and the totals over them at the top of the scale.
 * Where each face prints its own figure, or slabs count themselves, the
 * floor alone.
 */
export function StacksDrawing({
  picture,
  scale,
  unit,
  lit,
  grips,
  values,
  set,
  lastBy,
  build,
  lay,
}: KindProps<"stacks">) {
  const stageRef = useRef<HTMLDivElement>(null);
  const span = scale.max - scale.min;
  const floor = floorOf(scale);
  const laid = picture.stacks.map((stack) => ({
    stack,
    at: layStack(stack.amounts, span),
  }));
  const levelTop = Math.max(0, ...laid.map(({ at }) => at.top));

  const targets: Record<string, Record<`--${string}`, number>> = {
    "": { "--floor": floor },
    equals: { "--top": levelTop },
  };
  for (const { stack, at } of laid) {
    targets[`head:${stack.key}`] = { "--top": at.top };
    for (const part of at.parts)
      targets[part.key] = { "--o": part.o, "--v": part.v };
  }
  useSpringVars(stageRef, targets satisfies SpringTargets, { by: lastBy });

  const equal = picture.equal && laid.length === 2;
  const shared: Shared = {
    scale,
    span,
    unit,
    lit,
    grips,
    values,
    set,
    ledgered: equal,
    lastBy,
  };
  const flat = lay === "flat" || picture.flat === true;
  return (
    <div
      className={styles.picture}
      data-lay={flat ? "flat" : "stand"}
      data-count={laid.length}
    >
      {picture.date ? <p className={styles.date}>{picture.date}</p> : null}
      <div
        ref={stageRef}
        className={styles.stage}
        aria-hidden="true"
        data-count={laid.length}
        data-equal={equal || undefined}
        data-lit={lit.size > 0 || undefined}
        data-build={build}
        data-band={scale.min < 0 || undefined}
        data-sole={
          laid.every(({ stack }) => stack.amounts.length === 1) || undefined
        }
        style={vars({ "--floor": floor, "--count": laid.length })}
      >
        {flat ? null : (
          <StandingScale frame={scale} rules={equal} className={styles.scale} />
        )}
        {laid.map(({ stack, at }, index) => (
          <Fragment key={stack.key}>
            {index === 1 && equal ? (
              <div className={styles.equalsColumn}>
                <span
                  className={styles.equals}
                  data-spring="equals"
                  style={vars({ "--top": levelTop })}
                >
                  <span className={styles.equalsMark}>=</span>
                </span>
              </div>
            ) : null}
            <Column
              stack={stack}
              at={at}
              equalsBefore={index === 1 && equal}
              side={index === 0 && equal ? "end" : "start"}
              namesInHead={equal || laid.length === 1}
              shared={shared}
            />
          </Fragment>
        ))}
        {equal ? (
          <LyingScale frame={scale} className={styles.lyingScale} />
        ) : null}
      </div>
      <Said picture={picture} equal={equal} unit={unit} />
    </div>
  );
}

/** The picture in words for a screen reader: the drawing itself is hidden. */
function Said({
  picture,
  equal,
  unit,
}: {
  picture: StacksPicture;
  equal: boolean;
  unit: Unit;
}) {
  const said = picture.said
    ? picture.said
    : equal
      ? words["balance-sheet"].equals.replace(
          "{total}",
          formatIn(unit, picture.stacks[0]?.total ?? 0),
        )
      : null;
  return said ? <p className={styles.said}>{said}</p> : null;
}

function Column({
  stack,
  at,
  equalsBefore,
  side,
  namesInHead,
  shared,
}: {
  stack: Stack;
  at: LaidStack;
  equalsBefore: boolean;
  side: Side;
  namesInHead: boolean;
  shared: Shared;
}) {
  const wellRef = useRef<HTMLDivElement>(null);
  const word = unitWord(shared.unit, stack.total);
  const sole = stack.amounts.length === 1;
  const holes = stack.amounts.filter((amount) => amount.value < 0);
  // The free end: the top of the highest block that has a size.
  const end = stack.amounts.findLastIndex((amount) => amount.value > 0);
  const name = (
    <span className={styles.stackName}>
      {stack.name}
      {stack.note ? (
        <span className={styles.stackNote}>{stack.note}</span>
      ) : null}
    </span>
  );
  return (
    <div
      className={styles.column}
      data-plan={stack.plan || undefined}
      data-holed={at.holed || undefined}
      data-side={side}
    >
      <div
        className={styles.head}
        data-spring={`head:${stack.key}`}
        style={vars({ "--top": at.top })}
      >
        {equalsBefore ? <span className={styles.headEquals}>=</span> : null}
        {name}
        <span className={styles.total}>
          {stack.totalNote ? (
            <span className={styles.unit}>{stack.totalNote}</span>
          ) : null}
          <strong>
            <Count
              value={stack.total}
              by={shared.lastBy}
              format={formatAmount}
            />
          </strong>
          {word ? <span className={styles.unit}>{word}</span> : null}
        </span>
      </div>
      <div ref={wellRef} className={styles.well}>
        {shared.ledgered ? (
          <BarRules frame={shared.scale} className={styles.barRules} />
        ) : null}
        {stack.amounts.map((amount, index) => (
          <Block
            key={amount.key}
            amount={amount}
            index={index}
            part={at.parts[index]}
            end={index === end}
            sole={sole}
            stack={stack}
            wellRef={wellRef}
            shared={shared}
          />
        ))}
      </div>
      {namesInHead ? null : <div className={styles.foot}>{name}</div>}
      {holes.map((amount) => (
        <p
          key={amount.key}
          className={styles.holeNote}
          data-series={amount.series}
        >
          <span className={styles.minus}>−</span>
          {`${amount.name}, ${formatAmount(-amount.value)} ${
            amount.belowZero ?? words.belowZero
          }`}
        </p>
      ))}
    </div>
  );
}

function Block({
  amount,
  index,
  part,
  end,
  sole,
  stack,
  wellRef,
  shared,
}: {
  amount: Amount;
  /** From the floor up: the order blocks land in. */
  index: number;
  part: Placed;
  /** The stack's free end: its corners are rounded there. */
  end: boolean;
  sole: boolean;
  stack: Stack;
  wellRef: RefObject<HTMLDivElement | null>;
  shared: Shared;
}) {
  const grip = part.hole ? undefined : shared.grips[amount.key];
  const value = grip ? shared.values[grip.control.key] : 0;
  const drag = useBlockDrag({
    grip,
    value,
    span: shared.span,
    wellRef,
    onMove: (next) => {
      if (grip) shared.set(grip.control.key, next, "student");
    },
  });
  // The amount when the hand took hold, for the change the readout shows.
  const heldFrom = useRef<number | null>(null);
  if (drag.held && heldFrom.current === null) heldFrom.current = amount.value;
  if (!drag.held && heldFrom.current !== null) heldFrom.current = null;
  const change = amount.value - (heldFrom.current ?? amount.value);

  return (
    <div
      ref={drag.ref}
      {...drag.props}
      className={styles.block}
      data-spring={amount.key}
      data-series={amount.series}
      data-hole={part.hole || undefined}
      data-sunk={part.sunk || undefined}
      data-empty={amount.value === 0 || undefined}
      data-end={end || undefined}
      data-lit={shared.lit.has(amount.key) || undefined}
      data-held={drag.held || undefined}
      style={vars({ "--o": part.o, "--v": part.v, "--i": index })}
    >
      <div className={styles.face}>
        {stack.slabs ? (
          <Slabs count={amount.value} marked={stack.slabs.marked} />
        ) : null}
        {sole || part.hole ? null : (
          <span
            className={styles.label}
            data-figures={shared.ledgered ? undefined : ""}
          >
            <span className={styles.blockName}>{amount.name}</span>
            {shared.ledgered ? (
              amount.group ? (
                <span className={styles.group}>{amount.group}</span>
              ) : null
            ) : (
              <>
                <span className={styles.blockAmount}>
                  {formatIn(shared.unit, amount.value)}
                </span>
                <span className={styles.blockFigure} aria-hidden="true">
                  {formatAmount(amount.value)}
                </span>
              </>
            )}
          </span>
        )}
      </div>
      {grip ? <span className={styles.grip} /> : null}
      {drag.held ? (
        <span className={styles.readout}>
          <strong>{formatIn(shared.unit, amount.value)}</strong>
          <span>{formatSigned(change)}</span>
        </span>
      ) : null}
    </div>
  );
}

/** One slab a unit, such as one a Lesson; the marked ones carry an ink top. */
function Slabs({ count, marked }: { count: number; marked: number }) {
  return (
    <span className={styles.slabs}>
      {Array.from({ length: count }, (_, n) => n + 1).map((n) => (
        <span
          key={n}
          className={styles.slab}
          data-marked={n <= marked || undefined}
        />
      ))}
    </span>
  );
}

/**
 * The ledger under two balancing stacks: each block's name, group and
 * amount, the one place its figure is printed. Stacks that do not balance
 * carry their figures on the drawing and say themselves in words.
 */
export function stacksLedger(picture: StacksPicture): readonly LedgerGroup[] {
  if (!picture.equal) return [];
  return picture.stacks.map((stack) => ({
    key: stack.key,
    name: stack.name,
    rows: stack.amounts.map((amount) => {
      const note =
        amount.value < 0 ? (amount.belowZero ?? words.belowZero) : amount.group;
      return {
        key: amount.key,
        name: amount.name,
        value: amount.value,
        series: amount.series,
        ...(note ? { note } : {}),
      };
    }),
  }));
}

export const stacks: KindModule<"stacks"> = {
  Picture: StacksDrawing,
  ledger: stacksLedger,
  headlines: (picture) =>
    picture.stacks.map((stack) => ({ name: stack.name, value: stack.total })),
};
