"use client";

import { registry } from "../../registry";
import { startValues } from "../../sums/links";
import type { StacksPicture } from "../../types";
import { StacksDrawing } from ".";
import styles from "./ZeroSheet.module.css";

const sheet = registry["balance-sheet"];

/** The cart's balance sheet with every amount at zero: two empty stacks, 0 = 0. */
const zero: StacksPicture = (() => {
  const day = sheet.model(startValues(sheet));
  if (day.kind !== "stacks") throw new Error("balance-sheet draws stacks");
  return {
    kind: "stacks",
    equal: day.equal,
    stacks: day.stacks.map((stack) => ({
      ...stack,
      total: 0,
      amounts: stack.amounts.map((amount) => ({ ...amount, value: 0 })),
    })),
  };
})();

const none = new Set<string>();

/**
 * Two empty plans standing on one floor, both 0, with the "=" between: a
 * still picture for a page with nothing to show, such as the 404. `name` is
 * what a screen reader hears instead of the drawing.
 */
export function ZeroSheet({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={name}
      className={className ? `${styles.sheet} ${className}` : styles.sheet}
    >
      <StacksDrawing
        id="balance-sheet"
        picture={zero}
        scale={{ max: 8_000, min: 0 }}
        unit="dollars"
        lit={none}
        changed={none}
        grips={{}}
        values={startValues(sheet)}
        set={() => {}}
        lastBy={null}
        build="done"
        lay="stand"
      />
    </div>
  );
}
