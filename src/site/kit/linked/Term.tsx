"use client";

import type { ReactNode } from "react";
import type { Series } from "../types";
import { useLinked } from "./context";
import { seriesOf } from "./series";
import styles from "./Term.module.css";

export type TermProps = {
  /** An amount key ("equity"), a concept, or a control key ("loan"). */
  k: string;
  /** The colour of its words; by default the colour of what it names. */
  series?: Series;
  children: ReactNode;
};

/**
 * Words about an amount, in that amount's colour. Inside a LinkedScope it is
 * a toggle button: pressing it lights the amount in every Widget in the
 * scope, by click, tap or keyboard. Outside a scope it is only coloured.
 */
export function Term({ k, series, children }: TermProps) {
  const linked = useLinked();
  const tint = series ?? seriesOf(k);
  if (!linked) {
    return (
      <span className={styles.term} data-series={tint}>
        {children}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={styles.term}
      data-series={tint}
      aria-pressed={linked.active === k}
      onClick={() => linked.toggle(k)}
    >
      {children}
    </button>
  );
}
