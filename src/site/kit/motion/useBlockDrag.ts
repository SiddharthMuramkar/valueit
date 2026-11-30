import {
  type RefCallback,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { snap } from "../sums/snap";
import type { Grip } from "../types";

export type BlockDragOptions = {
  /** The control the block moves, and by how much; undefined: it does not move. */
  grip: Grip | undefined;
  /** The control's committed value. */
  value: number;
  /** Amount units across the whole length of the well: scaleMax − scaleMin. */
  span: number;
  /**
   * The element whose length is the whole scale. Its computed
   * `--drag-axis` says which way the scale runs: "block" (up the stack, the
   * default) or "inline" (along a bar, when stacks lie down).
   */
  wellRef: RefObject<HTMLElement | null>;
  /** Commit a snapped value as the Student's. */
  onMove: (value: number) => void;
  /** The hand let go after moving the block. */
  onRelease?: () => void;
};

export type BlockDrag = {
  /** Put on the block's grip (the block itself). */
  ref: RefCallback<HTMLElement>;
  /** Spread on the same element: marks it grabbable for the CSS. */
  props: { "data-grip"?: "" };
  /** True while the block is held. */
  held: boolean;
};

type Hold = {
  pointer: number;
  from: number;
  at: number;
  perUnit: number;
  inline: boolean;
};

/**
 * Grabbing a block moves its control.
 *
 * What the real version must do:
 * - Start only for the primary button; `setPointerCapture` on the grip and
 *   end on `pointerup`, `pointercancel` and `lostpointercapture`.
 * - Measure the well once at `pointerdown` (never while moving) to get pixels
 *   per unit; map movement along the axis to the control:
 *   `value = from + moved / perUnit / gain`, committed through `snap` only
 *   when the snapped value changes.
 * - Show the shown value between steps: give a little past either end, then
 *   hold; on release keep the hand's speed and settle on the nearest step
 *   with the Student's spring (see useSpringVars).
 * - The CSS sets `touch-action: none` on a grip in a standing stack and
 *   `pan-y` on a bar lying down, so a drag never fights page scroll.
 * - The range input stays the keyboard and single-pointer way: the block is
 *   never a tab stop.
 *
 * This version has no spring: the block follows in whole steps.
 */
export function useBlockDrag(options: BlockDragOptions): BlockDrag {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const [held, setHeld] = useState(false);

  const ref = useCallback<RefCallback<HTMLElement>>((grip) => {
    if (!grip) return;
    let hold: Hold | null = null;

    const move = (event: PointerEvent) => {
      if (!hold || event.pointerId !== hold.pointer) return;
      const { grip: link, onMove } = latest.current;
      if (!link) return;
      const at = hold.inline ? event.clientX : -event.clientY;
      const raw = hold.from + (at - hold.at) / hold.perUnit / link.gain;
      const next = snap(raw, link.control);
      if (next !== latest.current.value) onMove(next);
    };
    const end = (event: PointerEvent) => {
      if (!hold || event.pointerId !== hold.pointer) return;
      hold = null;
      setHeld(false);
      if (grip.hasPointerCapture(event.pointerId)) {
        grip.releasePointerCapture(event.pointerId);
      }
      latest.current.onRelease?.();
    };
    const start = (event: PointerEvent) => {
      const { grip: link, value, span, wellRef } = latest.current;
      const well = wellRef.current;
      if (!link || !well || event.button !== 0 || hold) return;
      const inline =
        getComputedStyle(well).getPropertyValue("--drag-axis").trim() ===
        "inline";
      const box = well.getBoundingClientRect();
      const length = inline ? box.width : box.height;
      if (length <= 0) return;
      event.preventDefault();
      grip.setPointerCapture(event.pointerId);
      hold = {
        pointer: event.pointerId,
        from: value,
        at: inline ? event.clientX : -event.clientY,
        perUnit: length / span,
        inline,
      };
      setHeld(true);
    };

    grip.addEventListener("pointerdown", start);
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
    grip.addEventListener("lostpointercapture", end);
    return () => {
      grip.removeEventListener("pointerdown", start);
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      grip.removeEventListener("lostpointercapture", end);
    };
  }, []);

  return { ref, props: options.grip ? { "data-grip": "" } : {}, held };
}
