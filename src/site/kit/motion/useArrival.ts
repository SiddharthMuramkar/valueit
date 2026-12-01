import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import type { BuildPhase } from "../types";
import { landing, planMs } from "./arrival";
import { reducedMotion } from "./reduced";

export type ArrivalOptions = {
  /**
   * When the Widget is built in front of the visitor: "never" shows it whole
   * from the start; "in-view" builds it the first time it scrolls into view,
   * unless it is already in view when the page wakes; "now" builds it the
   * first time it is seen, at once if it is on screen as it appears, as a
   * Widget the Chatbot builds.
   */
  when: "never" | "in-view" | "now";
  /** Blocks in the tallest stack: how long landing takes. */
  blocks?: number;
};

/** What is left of the arrival: nothing, the first sight, or the landing. */
type Waiting = "nothing" | "sight" | "landing";

/**
 * The "being built" entrance, once, the first time the Widget is seen. The
 * Widget writes the phase to its root as `data-build`, and every part reads
 * it from there.
 *
 * With "never" or "in-view" it is "done" on the server and in the first
 * render, so the server markup is whole and hydration matches; a visitor
 * without JavaScript sees the finished Widget. With "now" it starts at
 * "landing", so a Widget the server draws lands as the page first paints, in
 * CSS alone.
 *
 * A Widget out of sight (with "in-view", out of sight when the page wakes)
 * turns to its dashed "plan", out of sight, so nothing flashes. The first
 * time a third of it is seen it shows the plan for a beat, then "landing":
 * the blocks floor first, then the totals, the "=", the Ledger and the
 * controls in one fade, on the times in ./arrival. Then "done", for good:
 * hidden and shown again, it does not land again. With "now", a Widget on
 * screen as it appears lands at once; with "in-view", one already in view
 * when the page wakes stays as it is. Focus or a press inside it finishes it
 * at once. With `prefers-reduced-motion: reduce` it is "done" from the start.
 */
export function useArrival(
  ref: RefObject<HTMLElement | null>,
  { when, blocks = 3 }: ArrivalOptions,
): BuildPhase {
  const [phase, setPhase] = useState<BuildPhase>(
    when === "now" ? "landing" : "done",
  );
  const [waiting, setWaiting] = useState<Waiting>("nothing");

  useLayoutEffect(() => {
    const root = ref.current;
    if (when === "never" || !root) return;
    if (reducedMotion()) {
      setPhase("done");
      return;
    }
    const box = root.getBoundingClientRect();
    const seen =
      box.height > 0 && box.top < window.innerHeight && box.bottom > 0;
    if (seen && when === "in-view") return;
    setPhase(seen ? "landing" : "plan");
    setWaiting(seen ? "landing" : "sight");
  }, [ref, when]);

  useEffect(() => {
    const root = ref.current;
    if (waiting === "nothing" || !root) return;
    const timers: number[] = [];
    // Waiting for the first sight: a third of it in view starts the landing.
    const sight =
      waiting === "sight"
        ? new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return;
              sight?.disconnect();
              timers.push(
                window.setTimeout(() => setPhase("landing"), planMs),
                window.setTimeout(finish, planMs + landing(blocks).done),
              );
            },
            { threshold: 0.33 },
          )
        : undefined;
    const finish = () => {
      for (const timer of timers) clearTimeout(timer);
      sight?.disconnect();
      setPhase("done");
      setWaiting("nothing");
    };
    if (sight) sight.observe(root);
    else timers.push(window.setTimeout(finish, landing(blocks).done));
    root.addEventListener("focusin", finish);
    root.addEventListener("pointerdown", finish);
    return () => {
      for (const timer of timers) clearTimeout(timer);
      sight?.disconnect();
      root.removeEventListener("focusin", finish);
      root.removeEventListener("pointerdown", finish);
    };
  }, [waiting, ref, blocks]);

  return phase;
}
