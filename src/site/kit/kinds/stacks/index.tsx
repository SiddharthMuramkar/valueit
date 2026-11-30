import { Fragment, type RefObject, useRef } from "react";
import { useBlockDrag } from "../../motion/useBlockDrag";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { formatAmount, formatIn, unitWord } from "../../sums/format";
import {
  dotStep,
  type Fractions,
  fractions,
  type PartFraction,
} from "../../sums/fractions";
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
import styles from "./Stacks.module.css";

type Shared = {
  span: number;
  unit: Unit;
  lit: ReadonlySet<string>;
  grips: Readonly<Record<string, Grip>>;
  values: Values;
  set: (key: string, value: number, by: MovedBy) => void;
};

/**
 * Stacks of solid blocks on one scale, standing on a dotted floor, each
 * block with its name and amount, a total over each stack and an equals mark
 * between two that balance. Below zero hangs under the floor. Below 30rem the
 * stacks lie down as bars.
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
}: KindProps<"stacks">) {
  const stageRef = useRef<HTMLDivElement>(null);
  const span = scale.max - scale.min;
  const laid = picture.stacks.map((stack) => ({
    stack,
    f: fractions(stack.amounts, scale.max, scale.min),
  }));
  const floor = (0 - scale.min) / span;
  const levelTop = laid[0]?.f.top ?? 0;

  const targets: Record<string, Record<`--${string}`, number>> = {
    "": { "--floor": floor },
    equals: { "--top": levelTop },
  };
  for (const { stack, f } of laid) {
    targets[`head:${stack.key}`] = { "--top": f.top };
    for (const part of f.parts)
      targets[part.key] = { "--o": part.o, "--v": part.v };
  }
  useSpringVars(stageRef, targets satisfies SpringTargets, { by: lastBy });

  const shared: Shared = { span, unit, lit, grips, values, set };
  const equal = picture.equal && laid.length === 2;
  return (
    <div className={styles.picture}>
      {picture.date ? <p className={styles.date}>{picture.date}</p> : null}
      <div
        ref={stageRef}
        className={styles.stage}
        aria-hidden="true"
        data-count={laid.length}
        data-equal={equal || undefined}
        data-lit={lit.size > 0 || undefined}
        style={vars({
          "--floor": floor,
          "--count": laid.length,
          "--pitch": dotStep(grips, span) / scale.max,
        })}
      >
        {laid.map(({ stack, f }, index) => (
          <Fragment key={stack.key}>
            {index === 1 && equal ? (
              <div className={styles.equalsColumn}>
                <span
                  className={styles.equals}
                  data-spring="equals"
                  style={vars({ "--top": levelTop })}
                >
                  =
                </span>
              </div>
            ) : null}
            <Column
              stack={stack}
              f={f}
              equalsBefore={index === 1 && equal}
              shared={shared}
            />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function Column({
  stack,
  f,
  equalsBefore,
  shared,
}: {
  stack: Stack;
  f: Fractions;
  equalsBefore: boolean;
  shared: Shared;
}) {
  const wellRef = useRef<HTMLDivElement>(null);
  const word = unitWord(shared.unit, stack.total);
  const sole = stack.amounts.length === 1;
  return (
    <div className={styles.column}>
      <div
        className={styles.head}
        data-spring={`head:${stack.key}`}
        style={vars({ "--top": f.top })}
      >
        {equalsBefore ? <span className={styles.headEquals}>=</span> : null}
        <span className={styles.stackName}>
          {stack.name}
          {stack.note ? (
            <span className={styles.stackNote}>{stack.note}</span>
          ) : null}
        </span>
        <span className={styles.total}>
          <strong>{formatAmount(stack.total)}</strong>
          {word ? <span className={styles.unit}>{word}</span> : null}
        </span>
      </div>
      <div ref={wellRef} className={styles.well}>
        {stack.amounts.map((amount, index) => (
          <Block
            key={amount.key}
            amount={amount}
            part={f.parts[index]}
            sole={sole}
            wellRef={wellRef}
            shared={shared}
          />
        ))}
      </div>
    </div>
  );
}

function Block({
  amount,
  part,
  sole,
  wellRef,
  shared,
}: {
  amount: Amount;
  part: PartFraction;
  sole: boolean;
  wellRef: RefObject<HTMLDivElement | null>;
  shared: Shared;
}) {
  const grip = shared.grips[amount.key];
  const drag = useBlockDrag({
    grip,
    value: grip ? shared.values[grip.control.key] : 0,
    span: shared.span,
    wellRef,
    onMove: (value) => {
      if (grip) shared.set(grip.control.key, value, "student");
    },
  });
  return (
    <div
      ref={drag.ref}
      {...drag.props}
      className={styles.block}
      data-spring={amount.key}
      data-series={amount.series}
      data-below={part.below || undefined}
      data-empty={amount.value === 0 || undefined}
      data-lit={shared.lit.has(amount.key) || undefined}
      data-held={drag.held || undefined}
      style={vars({ "--o": part.o, "--v": part.v })}
    >
      <div className={styles.face}>
        {sole ? null : (
          <span className={styles.label}>
            <span className={styles.blockName}>{amount.name}</span>
            <span className={styles.blockAmount}>
              {formatIn(shared.unit, amount.value)}
            </span>
            {part.below ? (
              <span className={styles.belowWords}>
                {amount.belowZero ?? words.belowZero}
              </span>
            ) : amount.group ? (
              <span className={styles.group}>{amount.group}</span>
            ) : null}
          </span>
        )}
      </div>
    </div>
  );
}

/** Every stack's blocks, from the floor up as the bars read left to right, with its total. */
export function stacksLedger(picture: StacksPicture): readonly LedgerGroup[] {
  if (picture.stacks.every((stack) => stack.amounts.length === 1)) {
    return [
      {
        key: "stacks",
        rows: picture.stacks.map((stack) => ({
          key: stack.amounts[0].key,
          name: stack.name,
          value: stack.total,
          series: stack.amounts[0].series,
          ...(stack.note ? { note: stack.note } : {}),
        })),
        ...(picture.sum
          ? { total: { name: picture.sum.name, value: picture.sum.value } }
          : {}),
      },
    ];
  }
  return picture.stacks.map((stack) => ({
    key: stack.key,
    name: stack.name,
    rows: stack.amounts.map((amount) => ({
      key: amount.key,
      name: amount.name,
      value: amount.value,
      series: amount.series,
      ...(amount.value < 0
        ? { note: amount.belowZero ?? words.belowZero }
        : {}),
    })),
    total: { name: words.total, value: stack.total },
  }));
}

export const stacks: KindModule<"stacks"> = {
  Picture: StacksDrawing,
  ledger: stacksLedger,
  headlines: (picture) =>
    picture.stacks.map((stack) => ({ name: stack.name, value: stack.total })),
};
