import { type RefObject, useRef } from "react";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { formatAmount, formatIn, formatSigned } from "../../sums/format";
import { conceptOf } from "../../sums/links";
import type {
  Amount,
  BridgePicture,
  BridgeStep,
  Grip,
  KindModule,
  KindProps,
  MovedBy,
  Stack,
  StacksPicture,
  Unit,
  Values,
} from "../../types";
import { words } from "../../words";
import { Block, type Frame, floorOf, layStack } from "../switch/Floor";
import floor from "../switch/Floor.module.css";
import styles from "./Bridge.module.css";

const w = words["cash-bridge"];

/** Which year-end blocks a step of the year lands on, by its concept. */
const landsOn: Readonly<Record<string, readonly string[]>> = {
  "net-income": ["year-end.equity"],
  wear: ["year-end.cart", "year-end.machine"],
  grinder: ["year-end.grinder"],
  owes: ["year-end.owes"],
  equity: ["year-end.equity"],
};

/** The step and the blocks it lands on light together. */
function lights(lit: ReadonlySet<string>, picture: BridgePicture) {
  const all = new Set(lit);
  for (const group of picture.steps) {
    for (const part of group.parts ?? []) {
      const blocks = landsOn[conceptOf(part.key)] ?? [];
      if (lit.has(part.key) || blocks.some((key) => lit.has(key))) {
        all.add(part.key);
        for (const key of blocks) all.add(key);
      }
    }
  }
  if (lit.has(picture.start.key)) all.add("day-one.cash");
  if (lit.has(picture.end.key)) all.add("year-end.cash");
  return all;
}

/** The lowest any part of the picture reaches, to slide the floor past the band. */
function lowest(picture: BridgePicture): number {
  let at = picture.start.value;
  let low = Math.min(0, at);
  for (const group of picture.steps) {
    for (const part of group.parts ?? [group]) {
      at += part.value;
      low = Math.min(low, at);
    }
  }
  for (const sheet of [picture.sheets.before, picture.sheets.after]) {
    for (const stack of sheet.stacks) {
      const sunk = stack.amounts.reduce((s, a) => s + Math.min(a.value, 0), 0);
      low = Math.min(low, sunk);
    }
  }
  return low;
}

type Shared = {
  frame: Frame;
  span: number;
  unit: Unit;
  lit: ReadonlySet<string>;
  grips: Readonly<Record<string, Grip>>;
  values: Values;
  set: (key: string, value: number, by: MovedBy) => void;
};

/**
 * First day to last day, read top down: the day-one balance sheet, then each
 * step of the year's cash floating from where the last one ended, joined by
 * a line from one bar's end to the next, from Cash on day one to Cash at the
 * year's end, then the year-end balance sheet. A step's direction is where
 * it starts and ends on the shared scale, and its sign is printed. The bars
 * are flat: 44px for the balance sheets, 24px for each change. A loss is a
 * hole.
 */
export function BridgeDrawing({
  picture,
  scale,
  unit,
  lit,
  grips,
  values,
  set,
  lastBy,
  build,
}: KindProps<"bridge">) {
  const ref = useRef<HTMLDivElement>(null);
  const band = Math.min(-scale.min, Math.round(scale.max / 3 / 1_000) * 1_000);
  const frame: Frame = {
    max: scale.max,
    min: lowest(picture) < -band ? scale.min : -band,
  };
  const span = frame.max - frame.min;
  const shown = lights(lit, picture);
  const shared: Shared = { frame, span, unit, lit: shown, grips, values, set };

  const targets: Record<string, Record<`--${string}`, number>> = {
    "": { "--floor": floorOf(frame) },
  };
  const before = picture.sheets.before;
  const after = picture.sheets.after;
  for (const sheet of [before, after]) {
    for (const stack of sheet.stacks) {
      for (const part of layStack(stack.amounts, frame).parts) {
        targets[part.key] = { "--o": part.o, "--v": part.v };
      }
    }
  }
  let at = picture.start.value;
  const groups = picture.steps.map((group) => {
    const from = at;
    const steps = (group.parts ?? [group]).map((part) => {
      const start = at;
      at += part.value;
      const low = Math.min(start, at);
      targets[part.key] = {
        "--o": low / span,
        "--v": Math.abs(part.value) / span,
      };
      return { part, start };
    });
    return { group, steps, from, to: at };
  });
  useSpringVars(ref, targets satisfies SpringTargets, { by: lastBy });

  const change = picture.end.value - picture.start.value;
  const ownsBefore = before.stacks[0];
  const rightBefore = before.stacks[1];
  return (
    <div
      className={`${floor.root} ${styles.bridge}${shown.size > 0 ? ` ${floor.shade}` : ""}`}
      data-build={build}
      data-lay="flat"
    >
      <div
        ref={ref}
        className={styles.rows}
        aria-hidden="true"
        style={vars({ "--floor": floorOf(frame) })}
      >
        <p className={styles.date} data-row="date-before">
          {before.date}
        </p>
        {rightBefore ? (
          <SheetRow stack={rightBefore} row="before-right" shared={shared} />
        ) : null}
        {ownsBefore ? (
          <SheetRow
            stack={ownsBefore}
            row="before-owns"
            shared={shared}
            out={picture.start.value / span}
          />
        ) : null}
        {groups.map(({ group, steps, from, to }) => (
          <div
            key={group.key}
            className={styles.group}
            data-group={group.key}
            style={vars({ "--n": steps.length })}
            data-lit={
              steps.some(({ part }) => shown.has(part.key)) || undefined
            }
          >
            <p className={styles.groupHead}>
              <span>{group.name}</span>
              <strong className={styles.groupAmount}>
                {formatSigned(group.value)}
              </strong>
            </p>
            <div
              className={styles.track}
              data-pass=""
              data-bracket=""
              style={vars({ "--at": from / span })}
            >
              <span
                className={styles.span}
                style={vars({
                  "--o": Math.min(from, to) / span,
                  "--v": Math.abs(to - from) / span,
                })}
              />
            </div>
            {steps.map(({ part, start }) => (
              <StepRow
                key={part.key}
                step={part}
                start={start}
                shared={shared}
              />
            ))}
          </div>
        ))}
        <div className={styles.change} data-row="change">
          <p className={styles.changeLabel}>
            <span>{w.changeInCash}</span>
            <strong className={styles.amount}>{formatSigned(change)}</strong>
          </p>
          <div
            className={styles.track}
            data-pass=""
            style={vars({ "--at": picture.end.value / span })}
          >
            <span
              className={styles.span}
              style={vars({
                "--o": Math.min(picture.start.value, picture.end.value) / span,
                "--v": Math.abs(change) / span,
              })}
            />
          </div>
        </div>
        <div className={styles.dateRow} data-row="date-after">
          <p className={styles.date}>{after.date}</p>
          <div
            className={styles.track}
            data-pass=""
            data-thin=""
            style={vars({ "--at": picture.end.value / span })}
          />
        </div>
        {after.stacks.map((stack, index) => (
          <SheetRow
            key={stack.key}
            stack={stack}
            row={index === 0 ? "after-owns" : "after-right"}
            shared={shared}
            at={index === 0 ? picture.end.value / span : undefined}
          />
        ))}
      </div>
      <TextVersion picture={picture} unit={unit} />
    </div>
  );
}

function SheetRow({
  stack,
  row,
  shared,
  at,
  out,
}: {
  stack: Stack;
  row: string;
  shared: Shared;
  /** Where a connector from the step above lands. */
  at?: number;
  /** Where a connector to the step below leaves. */
  out?: number;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const parts = layStack(stack.amounts, shared.frame).parts;
  // The free end: the far end of the last block that has a size.
  const end = stack.amounts.findLastIndex((amount) => amount.value > 0);
  const joint = at ?? out;
  return (
    <div className={styles.sheetRow} data-row={row}>
      <p className={styles.head}>
        <span className={styles.stackName}>{stack.name}</span>
        <strong className={styles.total}>{formatAmount(stack.total)}</strong>
      </p>
      <div
        ref={trackRef}
        className={styles.track}
        data-in={at === undefined ? undefined : ""}
        data-out={out === undefined ? undefined : ""}
        style={joint === undefined ? undefined : vars({ "--at": joint })}
      >
        {stack.amounts.map((amount, index) => (
          <Block
            key={amount.key}
            amount={amount}
            part={parts[index]}
            face={
              parts[index].hole ? (amount.belowZero ?? amount.name) : undefined
            }
            lit={shared.lit.has(amount.key)}
            end={index === end}
            grip={shared.grips[amount.key]}
            values={shared.values}
            span={shared.span}
            wellRef={trackRef as RefObject<HTMLElement | null>}
            set={shared.set}
            className={styles.sheetBlock}
          />
        ))}
      </div>
    </div>
  );
}

function StepRow({
  step,
  start,
  shared,
}: {
  step: Amount;
  start: number;
  shared: Shared;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const end = start + step.value;
  const loss = conceptOf(step.key) === "net-income" && step.value < 0;
  const part = {
    key: step.key,
    o: Math.min(start, end) / shared.span,
    v: Math.abs(step.value) / shared.span,
    hole: loss,
  };
  return (
    <div className={styles.stepRow} data-fall={step.value < 0 || undefined}>
      <p className={styles.label}>
        {loss ? (
          <span>{words.figure(w.loss, formatAmount(-step.value))}</span>
        ) : (
          <>
            <span>{step.name}</span>
            <strong className={styles.amount}>
              {formatSigned(step.value)}
            </strong>
          </>
        )}
      </p>
      <div ref={trackRef} className={styles.track}>
        <Block
          amount={step}
          part={part}
          face=""
          lit={shared.lit.has(step.key)}
          end
          grip={shared.grips[step.key]}
          values={shared.values}
          span={shared.span}
          wellRef={trackRef as RefObject<HTMLElement | null>}
          set={shared.set}
          className={styles.step}
        />
      </div>
    </div>
  );
}

/** The bridge for a screen reader: an ordered list, in three groups. */
function TextVersion({
  picture,
  unit,
}: {
  picture: BridgePicture;
  unit: Unit;
}) {
  const sheet = (each: StacksPicture) =>
    each.stacks.map((stack) =>
      words.figure(
        stack.name,
        `${formatIn(unit, stack.total)}: ${stack.amounts
          .map((amount) =>
            [
              words.figure(amount.name, formatIn(unit, amount.value)),
              amount.value < 0 ? amount.belowZero : amount.group,
            ]
              .filter(Boolean)
              .join(", "),
          )
          .join("; ")}`,
      ),
    );
  const line = (step: BridgeStep | Amount) =>
    words.figure(step.name, formatSigned(step.value));
  return (
    <ol className={styles.textVersion}>
      <li>
        {picture.sheets.before.date}
        <ul>
          {sheet(picture.sheets.before).map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </li>
      <li>
        {words.figure(picture.start.name, formatIn(unit, picture.start.value))}
      </li>
      {picture.steps.map((group) => (
        <li key={group.key}>
          {line(group)}
          <ol>
            {(group.parts ?? []).map((part) => (
              <li key={part.key}>{line(part)}</li>
            ))}
          </ol>
        </li>
      ))}
      <li>
        {words.figure(
          w.changeInCash,
          formatSigned(picture.end.value - picture.start.value),
        )}
      </li>
      <li>
        {[
          words.figure(picture.end.name, formatIn(unit, picture.end.value)),
          picture.end.value < 0 ? picture.end.belowZero : undefined,
        ]
          .filter(Boolean)
          .join(", ")}
      </li>
      <li>
        {picture.sheets.after.date}
        <ul>
          {sheet(picture.sheets.after).map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </li>
    </ol>
  );
}

export const bridge: KindModule<"bridge"> = {
  Picture: BridgeDrawing,
  headlines: (picture) => [
    { name: picture.profit.name, value: picture.profit.value },
    { name: picture.end.name, value: picture.end.value },
    ...picture.sheets.after.stacks.map((stack) => ({
      name: stack.name,
      value: stack.total,
    })),
  ],
};
