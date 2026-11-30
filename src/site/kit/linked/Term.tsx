"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Miniature } from "../parts/Miniature";
import type { Series } from "../types";
import { useLinked } from "./context";
import { seriesOf } from "./series";
import styles from "./Term.module.css";

export type TermProps = {
  /** An amount key ("equity"), a concept, or a control key ("loan"). */
  k: string;
  /** The colour of its block; by default the colour of what it names. */
  series?: Series;
  /** Words in the block's tint, as inside a recording; ink by default. */
  tinted?: boolean;
  children: ReactNode;
};

/** Where a run of words ends: Terms in one of these share one tab stop. */
const run = "p, li, dd, dt, figcaption, blockquote, td";

/**
 * A coloured word: its block in miniature, then the word. Inside a
 * LinkedScope it is a toggle button that lights the amount in every Widget in
 * the scope, by click, tap or keyboard, and lights it while it has focus or
 * the pointer. A run of words is one tab stop; the arrow keys move between
 * its Terms. Outside a scope it is only the word and its block.
 */
export function Term({ k, series, tinted = false, children }: TermProps) {
  const linked = useLinked();
  const tint = series ?? seriesOf(k);
  const ref = useRef<HTMLButtonElement>(null);
  const [tabStop, setTabStop] = useState(true);
  const pressed = linked?.pressed === k;

  useLayoutEffect(() => {
    const self = ref.current;
    if (!self) return;
    const terms = termsBeside(self);
    const home =
      terms.find((each) => each.getAttribute("aria-pressed") === "true") ??
      terms[0];
    setTabStop(home === self);
  });

  if (!linked) {
    return (
      <span
        className={styles.term}
        data-series={tint}
        data-tinted={tinted || undefined}
      >
        <Miniature series={tint} />
        {children}
      </span>
    );
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    const terms = termsBeside(event.currentTarget);
    const at = terms.indexOf(event.currentTarget);
    const next = terms[(at + step + terms.length) % terms.length];
    if (next && next !== event.currentTarget) {
      event.preventDefault();
      next.focus();
    }
  };

  return (
    <button
      ref={ref}
      type="button"
      className={styles.term}
      data-term=""
      data-series={tint}
      data-tinted={tinted || undefined}
      data-lit={linked.wordsLit.has(k) || undefined}
      aria-pressed={pressed}
      tabIndex={tabStop ? 0 : -1}
      onClick={() => linked.toggle(k)}
      onFocus={() => linked.preview(k)}
      onBlur={() => linked.preview(null)}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") linked.preview(k);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") linked.preview(null);
      }}
      onKeyDown={onKeyDown}
    >
      <Miniature series={tint} />
      {children}
    </button>
  );
}

/** The Terms in the same run of words as this one, in reading order. */
function termsBeside(term: HTMLElement): HTMLElement[] {
  const within = term.closest(run) ?? term.parentElement;
  return within
    ? [...within.querySelectorAll<HTMLElement>("[data-term]")]
    : [term];
}
