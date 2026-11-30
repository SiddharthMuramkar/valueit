import { type RefObject, useLayoutEffect } from "react";
import type { MovedBy } from "../types";

/**
 * CSS custom properties to write, by element. The key "" is the element the
 * ref holds; any other key is the `data-spring` value of an element inside
 * it, such as a block. Values are plain numbers, usually fractions of the
 * scale: `{ machine: { "--o": 0.375, "--v": 0.3125 } }`.
 */
export type SpringTargets = Readonly<
  Record<string, Readonly<Record<`--${string}`, number>>>
>;

export type SpringOptions = {
  /** Who moved the values last: picks the spring. null draws at once. */
  by: MovedBy | null;
};

/**
 * Shown values chase committed values, written to CSS custom properties.
 *
 * The renderer also puts every target in its markup as an inline custom
 * property, so the server draws the picture whole and the page is right
 * before this runs. When the targets change, React writes the new targets
 * into the style attribute; this hook then owns the in-between.
 *
 * What the real version must do:
 * - Keep, per element and property, a shown value and a speed. On a change of
 *   target, in a layout effect (before paint), write the shown value back over
 *   the target React just wrote, so nothing jumps for a frame.
 * - Run one requestAnimationFrame loop for the whole hook, stepping each value
 *   with `stepSpring` from ../sums/spring at `springs[by]` (the Student's hand
 *   560 / 31, the Chatbot's 250 / 24), in sub-steps of at most 1/240 s, and
 *   writing every value each frame with `style.setProperty`. Stop the loop
 *   when every value has `settled`; never read layout inside it.
 * - With `prefers-reduced-motion: reduce`, or `by` null, write the targets at
 *   once and run no loop. Cancel the loop on unmount.
 *
 * This version is instant: it writes the targets at once.
 */
export function useSpringVars(
  ref: RefObject<HTMLElement | null>,
  targets: SpringTargets,
  _options: SpringOptions,
): void {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    for (const [key, vars] of Object.entries(targets)) {
      const element =
        key === ""
          ? root
          : root.querySelector<HTMLElement>(
              `[data-spring="${CSS.escape(key)}"]`,
            );
      if (!element) continue;
      for (const [name, value] of Object.entries(vars)) {
        element.style.setProperty(name, String(value));
      }
    }
  });
}
