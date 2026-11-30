import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import type { BuildPhase } from "../types";
import { landing, planMs } from "./arrival";
import { reducedMotion } from "./reduced";

export type ArrivalOptions = {
  /**
   * When the Widget is built in front of the visitor: "never" shows it whole
   * from the start; "in-view" builds it the first time it scrolls into view;
   * "now" lands its blocks as the page first paints, in CSS alone (the
   * Widget marks its root `data-arrive="now"`), so this stays "done".
   */
  when: "never" | "in-view" | "now";
  /** Blocks in the tallest stack, and ledger rows: how long landing takes. */
  blocks?: number;
  rows?: number;
};

/**
 * The "being built" entrance. The Widget writes the phase to its root as
 * `data-build`, and every part reads it from there.
 *
 * It is "done" on the server and in the first render, so the server markup is
 * whole and hydration matches; a visitor without JavaScript sees the finished
 * Widget. With "in-view", a Widget out of sight when the page wakes turns to
 * its dashed "plan" (out of sight, so nothing flashes), and the first time a
 * third of it scrolls into view it shows the plan for a beat, then "landing"
 * (blocks floor first, the totals and equals mark, the ledger, the controls,
 * on the times in ./arrival), then "done". A Widget already in view when the
 * page wakes stays as it is. Focus or a press inside it finishes it at once.
 * With `prefers-reduced-motion: reduce` it stays "done".
 */
export function useArrival(
  ref: RefObject<HTMLElement | null>,
  { when, blocks = 3, rows = 0 }: ArrivalOptions,
): BuildPhase {
  const [phase, setPhase] = useState<BuildPhase>("done");
  const [armed, setArmed] = useState(false);

  useLayoutEffect(() => {
    const root = ref.current;
    if (when !== "in-view" || !root || reducedMotion()) return;
    const box = root.getBoundingClientRect();
    const seen =
      box.height > 0 && box.top < window.innerHeight && box.bottom > 0;
    if (seen) return;
    setPhase("plan");
    setArmed(true);
  }, [ref, when]);

  useEffect(() => {
    const root = ref.current;
    if (!armed || !root) return;
    const timers: number[] = [];
    const finish = () => {
      for (const timer of timers) clearTimeout(timer);
      observer.disconnect();
      setPhase("done");
      setArmed(false);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        timers.push(
          window.setTimeout(() => setPhase("landing"), planMs),
          window.setTimeout(finish, planMs + landing(blocks, rows).done),
        );
      },
      { threshold: 0.33 },
    );
    observer.observe(root);
    root.addEventListener("focusin", finish);
    root.addEventListener("pointerdown", finish);
    return () => {
      for (const timer of timers) clearTimeout(timer);
      observer.disconnect();
      root.removeEventListener("focusin", finish);
      root.removeEventListener("pointerdown", finish);
    };
  }, [armed, ref, blocks, rows]);

  return phase;
}
