import { useRef } from "react";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { registry } from "../../registry";
import { formatAmount } from "../../sums/format";
import type {
  Case,
  KindModule,
  KindProps,
  LedgerGroup,
  StacksPicture,
} from "../../types";
import { words } from "../../words";
import {
  type Frame,
  floorOf,
  layStack,
  Sheet,
  sheetTargets,
} from "../switch/Floor";
import floor from "../switch/Floor.module.css";
import { PlainSideBySide } from "./Plain";
import styles from "./SideBySide.module.css";

type SheetCase = Case & { picture: StacksPicture };

function isSheet(each: Case): each is SheetCase {
  return each.picture.kind === "stacks";
}

/** The amounts under a case's tick block, and the tick's base. */
function tickBase(each: SheetCase): number {
  const stack = each.picture.stacks.find((one) =>
    one.amounts.some((amount) => amount.key === each.tickOn),
  );
  if (!stack) return 0;
  const index = stack.amounts.findIndex((amount) => amount.key === each.tickOn);
  return stack.amounts
    .slice(0, index)
    .reduce((sum, amount) => sum + amount.value, 0);
}

/**
 * Two balance sheets on one scale and one floor, heads level over the top of
 * the scale, each head printing its own total (a bare "both" read as a
 * broken figure). Four narrow stacks: each face carries its name only, and
 * the Ledger the groups and amounts, marking shared rows "both". What
 * differs, a buyer's price, is a dashed tick from the machine's base with its
 * amount at its end. Lying down, the cases stack, zero aligned. The scale's
 * amounts print once: in the gutter before the first sheet where they stand,
 * under the last sheet's bars where they lie down.
 */
function Machines({
  id,
  picture,
  scale,
  lit,
  grips,
  values,
  set,
  lastBy,
  build,
  lay,
}: KindProps<"side-by-side">) {
  const ref = useRef<HTMLDivElement>(null);
  const cases = picture.cases.filter(isSheet);
  const reach = Math.max(
    0,
    ...registry[id].controls.map((control) => control.max),
  );
  const frame: Frame = {
    max: Math.max(
      scale.max,
      ...cases.map((each) => (each.tickOn ? tickBase(each) + reach : 0)),
    ),
    min: Math.min(scale.min, 0),
  };
  const span = frame.max - frame.min;
  const targets: Record<string, Record<`--${string}`, number>> = {
    "": { "--floor": floorOf(frame) },
  };
  for (const each of cases) {
    Object.assign(targets, sheetTargets(each.picture, frame));
    for (const tick of each.aside ?? []) {
      if (!each.tickOn) continue;
      const base = layStack(
        [{ key: "base", value: tickBase(each) }],
        frame,
      ).top;
      targets[`tick:${each.tickOn}`] = {
        "--o": base,
        "--v": tick.value / span,
      };
    }
  }
  useSpringVars(ref, targets satisfies SpringTargets, { by: lastBy });
  const w = words["two-machines"];
  return (
    <div
      ref={ref}
      className={`${floor.root} ${styles.pair}${lit.size > 0 ? ` ${floor.shade}` : ""}`}
      aria-hidden="true"
      data-lay={lay}
      data-build={build}
      style={vars({ "--floor": floorOf(frame) })}
    >
      <div className={styles.cases}>
        {cases.map((each, index) => (
          <div key={each.key} className={styles.case}>
            <div className={styles.caseHead}>
              <p className={styles.caseName}>{each.name}</p>
              {(each.aside ?? []).map((tick) => (
                <p
                  key={tick.key}
                  className={styles.caption}
                  data-lit={lit.has(tick.key) || undefined}
                >
                  <span className={styles.dash} />
                  {words.figure(w.tick, formatAmount(tick.value))}
                </p>
              ))}
            </div>
            <Sheet
              picture={each.picture}
              frame={frame}
              lit={lit}
              grips={grips}
              values={values}
              set={set}
              build={build}
              namesOnly
              figures={{
                standing: index === 0,
                lying: index === cases.length - 1,
              }}
              ticks={
                each.tickOn
                  ? (each.aside ?? []).map((tick) => ({
                      on: each.tickOn ?? "",
                      value: tick.value,
                    }))
                  : []
              }
            />
          </div>
        ))}
      </div>
      {picture.note ? <p className={styles.note}>{picture.note}</p> : null}
    </div>
  );
}

export function SideBySideDrawing(props: KindProps<"side-by-side">) {
  return props.picture.cases.every(isSheet) ? (
    <Machines {...props} />
  ) : (
    <PlainSideBySide {...props} />
  );
}

/** Each block once, marked "both" where the two sheets agree. */
function sideLedger(cases: readonly Case[]): readonly LedgerGroup[] {
  const [first, second] = cases;
  if (!first || !isSheet(first) || !second || !isSheet(second)) return [];
  const other = new Map(
    second.picture.stacks
      .flatMap((stack) => stack.amounts)
      .map((amount) => [amount.key.slice(amount.key.indexOf(".")), amount]),
  );
  return first.picture.stacks.map((stack) => ({
    key: stack.key,
    name: stack.name,
    rows: stack.amounts.map((amount) => {
      const twin = other.get(amount.key.slice(amount.key.indexOf(".")));
      const same = twin?.value === amount.value;
      return {
        key: amount.key,
        name: same ? amount.name : `${first.name}, ${amount.name}`,
        value: amount.value,
        series: amount.series,
        ...(same ? { note: words["two-machines"].both } : {}),
      };
    }),
  }));
}

export const sideBySide: KindModule<"side-by-side"> = {
  Picture: SideBySideDrawing,
  ledger: (picture) => sideLedger(picture.cases),
  headlines: (picture) =>
    picture.cases.flatMap((each) =>
      each.picture.kind === "stacks"
        ? each.picture.stacks.map((stack) => ({
            name: `${each.name}, ${stack.name}`,
            value: stack.total,
          }))
        : each.picture.lines
            .filter((line) => line.role === "result")
            .slice(-1)
            .map((line) => ({
              name: `${each.name}, ${line.name}`,
              value: line.value,
            })),
    ),
};
