import { useRef } from "react";
import { type SpringTargets, useSpringVars } from "../../motion/useSpringVars";
import { vars } from "../../parts/vars";
import { dotStep } from "../../sums/fractions";
import type {
  KindModule,
  KindProps,
  LedgerGroup,
  StacksPicture,
} from "../../types";
import { floorOf, Sheet, sheetTargets } from "./Floor";
import styles from "./Floor.module.css";

/**
 * The year-end balance sheet with the coffee machine recorded one of two
 * ways. The two-way switch is the Widget's own control, a radio pair; here
 * the picture follows it. On today's estimate the machine's face says so,
 * its free end is dashed, and dashed outlines keep where it and Left for
 * Maya stood at what it cost.
 */
export function SwitchDrawing({
  picture,
  scale,
  lit,
  grips,
  values,
  set,
  lastBy,
  build,
  lay,
}: KindProps<"switch">) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = { max: scale.max, min: Math.min(scale.min, 0) };
  const floor = floorOf(frame);
  const targets: SpringTargets = {
    "": { "--floor": floor },
    ...sheetTargets(picture.sheet, frame, false, picture.was),
  };
  useSpringVars(ref, targets, { by: lastBy });
  const span = frame.max - frame.min;
  return (
    <div
      ref={ref}
      className={lit.size > 0 ? `${styles.root} ${styles.shade}` : styles.root}
      aria-hidden="true"
      data-lay={lay}
      data-build={build}
      data-chosen={picture.chosen}
      style={vars({
        "--floor": floor,
        "--pitch": dotStep(grips, span) / span,
      })}
    >
      <Sheet
        picture={picture.sheet}
        frame={frame}
        lit={lit}
        grips={grips}
        values={values}
        set={set}
        build={build}
        faces={picture.faces}
        guesses={new Set(Object.keys(picture.faces ?? {}))}
        was={picture.was}
      />
    </div>
  );
}

/** Each side's blocks, from the floor up, with the words on their faces. */
export function sheetLedger(
  sheet: StacksPicture,
  faces: Readonly<Record<string, string>> = {},
): readonly LedgerGroup[] {
  return sheet.stacks.map((stack) => ({
    key: stack.key,
    name: stack.name,
    rows: stack.amounts.map((amount) => ({
      key: amount.key,
      name: faces[amount.key] ?? amount.name,
      value: amount.value,
      series: amount.series,
      ...(amount.value < 0 && amount.belowZero
        ? { note: amount.belowZero }
        : amount.group
          ? { note: amount.group }
          : {}),
    })),
  }));
}

export const switchKind: KindModule<"switch"> = {
  Picture: SwitchDrawing,
  ledger: (picture) => sheetLedger(picture.sheet, picture.faces),
  headlines: (picture) =>
    picture.sheet.stacks.map((stack) => ({
      name: stack.name,
      value: stack.total,
    })),
};
