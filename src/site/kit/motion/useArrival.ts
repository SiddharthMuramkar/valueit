import type { RefObject } from "react";
import type { BuildPhase } from "../types";

export type ArrivalOptions = {
  /**
   * When the Widget is built in front of the visitor: "never" shows it whole
   * from the start; "in-view" builds it the first time it scrolls into view;
   * "now" builds it as soon as it is on the page.
   */
  when: "never" | "in-view" | "now";
};

/**
 * The "being built" entrance. The Widget writes the phase to its root as
 * `data-build`, and every part reads it from there.
 *
 * What the real version must do:
 * - Start at "done" on the server and in the first client render, so the
 *   server markup is whole and hydration matches; a visitor without
 *   JavaScript sees the finished Widget.
 * - When `when` asks for an entrance and motion is allowed, go to "plan" (a
 *   dashed outline holds every block's place, so nothing moves the page),
 *   then "landing" (blocks land floor first, totals and the equals mark
 *   follow, the ledger fills, the controls rise), then "done", within about
 *   a second, each step on `--t-*` times and `--ease-spring` curves.
 * - "in-view": an IntersectionObserver on `ref`, once.
 * - With `prefers-reduced-motion: reduce`, stay at "done".
 *
 * This version is instant: it is always "done".
 */
export function useArrival(
  _ref: RefObject<HTMLElement | null>,
  _options: ArrivalOptions,
): BuildPhase {
  return "done";
}
