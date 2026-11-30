import {
  type RefCallback,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { formatControl, formatSigned } from "../sums/format";
import { dragValue, heldValue, snap } from "../sums/snap";
import type { ControlDef, Grip } from "../types";
import { setLead } from "./lead";
import styles from "./Readout.module.css";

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

/** Pixels the hand moves before a press becomes a drag. */
const deadZone = 4;

type Hold = {
  pointer: number;
  touch: boolean;
  from: number;
  /** Where the press started, along the axis (up or right positive). */
  at: number;
  perUnit: number;
  inline: boolean;
  moving: boolean;
  /** The hand's value, before snapping: where the block's edge is drawn. */
  raw: number;
  /** The last two readings of the hand, for its speed on release. */
  trail: { t: number; raw: number }[];
  readout: Readout | null;
  /** Elements carrying a lead. */
  led: HTMLElement[];
};

/**
 * The figure that travels with a held block: the amount, and how far it has
 * moved. Visual only; the range beside the block says the same to a screen
 * reader.
 */
class Readout {
  element: HTMLElement;
  amount: HTMLElement;
  change: HTMLElement;
  host: HTMLElement;
  box: DOMRect;
  size = { width: 0, height: 0 };

  constructor(host: HTMLElement, control: ControlDef) {
    this.host = host;
    this.element = document.createElement("span");
    this.element.className = styles.readout;
    this.element.setAttribute("aria-hidden", "true");
    this.amount = document.createElement("b");
    this.change = document.createElement("span");
    this.element.append(this.amount, this.change);
    host.append(this.element);
    // Measured once, with the widest figures it can show.
    this.show(control, control.max, control.min - control.max);
    this.size = {
      width: this.element.offsetWidth,
      height: this.element.offsetHeight,
    };
    this.box = host.getBoundingClientRect();
  }

  show(control: ControlDef, value: number, change: number) {
    this.amount.textContent = formatControl(control, value);
    const signed = change === 0 ? "" : formatSigned(change);
    this.change.textContent = signed && control.percent ? `${signed}%` : signed;
  }

  /**
   * Beside a mouse; above a finger and to its left, where neither the finger
   * nor the totals at the end of a bar lying down are covered.
   */
  place(x: number, y: number, touch: boolean) {
    // Measured again on each move: the page may have scrolled under the hold.
    this.box = this.host.getBoundingClientRect();
    const { width, height } = this.size;
    const left = x - this.box.left + (touch ? -width - 28 : 18);
    const top = y - this.box.top + (touch ? -height - 12 : -height / 2);
    const clamp = (n: number, most: number) =>
      Math.round(Math.min(Math.max(n, 0), Math.max(most, 0)));
    this.element.style.setProperty(
      "--x",
      `${clamp(left, this.box.width - width)}px`,
    );
    this.element.style.setProperty(
      "--y",
      `${clamp(top, this.box.height - height)}px`,
    );
  }

  remove() {
    this.element.remove();
  }
}

/**
 * Picking a block up by its grip moves its control.
 *
 * Only the primary button starts a hold; the grip captures the pointer, so
 * the hold follows a hand that leaves it, and ends on `pointerup`. The well
 * is measured once, at the press. Movement along the block's axis maps one
 * to one onto the scale: the control takes the nearest step, committed only
 * when the step changes, while the block's edge follows the hand between
 * steps (a lead on its spring, see ./lead), giving a little past either end.
 * Let go, it settles on the step at the hand's speed with the Student's
 * spring. Escape, or the browser taking the gesture for a scroll
 * (`pointercancel`), puts the control back where it was.
 *
 * The CSS gives a grip `touch-action: none` in a standing stack and `pan-y`
 * on a bar lying down, so on a phone the page still scrolls under a finger
 * that moves up or down. The native range beside the picture is the
 * keyboard and single-pointer way to every amount: the block is never a tab
 * stop, and pressing it does not move focus.
 */
export function useBlockDrag(options: BlockDragOptions): BlockDrag {
  const latest = useRef(options);
  const holdRef = useRef<Hold | null>(null);
  const gripRef = useRef<HTMLElement | null>(null);
  const [held, setHeld] = useState(false);

  /** Draw the held block, and what rides on it, at the hand's value. */
  const lead = useCallback(() => {
    const hold = holdRef.current;
    const grip = gripRef.current;
    const { grip: link, value, span, wellRef } = latest.current;
    if (!hold || !grip || !link || span <= 0) return;
    const shown = heldValue(hold.raw, link.control);
    const by = ((shown - value) * link.gain) / span;
    const led: [HTMLElement, Record<string, number>][] = [];
    // A block hanging below zero grows the other way: it steps on its spring.
    if (!grip.hasAttribute("data-below")) {
      led.push([grip, { "--v": by }]);
      for (
        let above = grip.nextElementSibling;
        above;
        above = above.nextElementSibling
      ) {
        if (above instanceof HTMLElement && above.dataset.spring) {
          led.push([above, { "--o": by }]);
        }
      }
      const head = wellRef.current?.parentElement?.querySelector<HTMLElement>(
        ':scope > [data-spring^="head:"]',
      );
      if (head) led.push([head, { "--top": by }]);
    }
    hold.led = led.map(([element]) => element);
    for (const [element, vars] of led) setLead(element, vars);
  }, []);

  /** Take the hand off: at its speed, or still when the move is undone. */
  const letGo = useCallback((hold: Hold, speed: number) => {
    const { grip: link, span } = latest.current;
    const by = link && span > 0 ? (speed * link.gain) / span : 0;
    for (const element of hold.led) {
      setLead(element, null, { "--v": by, "--o": by, "--top": by });
    }
    hold.led = [];
  }, []);

  useLayoutEffect(() => {
    latest.current = options;
    // A commit moved the target under the hand: keep the edge where it is.
    if (holdRef.current?.moving) lead();
  });

  const ref = useCallback<RefCallback<HTMLElement>>(
    (grip) => {
      if (!grip) return;
      gripRef.current = grip;

      const end = (event: PointerEvent | KeyboardEvent, undo: boolean) => {
        const hold = holdRef.current;
        if (!hold) return;
        if ("pointerId" in event && event.pointerId !== hold.pointer) return;
        holdRef.current = null;
        document.removeEventListener("keydown", onEscape, true);
        if (grip.hasPointerCapture(hold.pointer)) {
          grip.releasePointerCapture(hold.pointer);
        }
        hold.readout?.remove();
        const { grip: link, value, onMove, onRelease } = latest.current;
        if (undo && link && value !== hold.from) onMove(hold.from);
        const [a, b] = hold.trail;
        const recent = a && b && performance.now() - b.t < 100;
        const speed =
          !undo && recent && b.t > a.t
            ? ((b.raw - a.raw) / (b.t - a.t)) * 1e3
            : 0;
        letGo(hold, speed);
        setHeld(false);
        if (hold.moving && !undo) onRelease?.();
      };
      const onEscape = (event: KeyboardEvent) => {
        if (event.key !== "Escape" || !holdRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        end(event, true);
      };

      const move = (event: PointerEvent) => {
        const hold = holdRef.current;
        if (!hold || event.pointerId !== hold.pointer) return;
        const { grip: link, onMove } = latest.current;
        if (!link) return;
        const along = hold.inline ? event.clientX : -event.clientY;
        const moved = along - hold.at;
        if (!hold.moving && Math.abs(moved) < deadZone) return;
        hold.moving = true;
        hold.raw = dragValue(
          { from: hold.from, perUnit: hold.perUnit, gain: link.gain },
          moved,
        );
        hold.trail = [
          hold.trail.at(-1) ?? { t: 0, raw: hold.raw },
          {
            t: event.timeStamp,
            raw: hold.raw,
          },
        ];
        const next = snap(hold.raw, link.control);
        if (next !== latest.current.value) onMove(next);
        lead();
        hold.readout?.show(link.control, next, next - hold.from);
        hold.readout?.place(event.clientX, event.clientY, hold.touch);
      };

      const start = (event: PointerEvent) => {
        const { grip: link, value, span, wellRef } = latest.current;
        const well = wellRef.current;
        if (!link || !well || event.button !== 0 || holdRef.current) return;
        const inline =
          getComputedStyle(well).getPropertyValue("--drag-axis").trim() ===
          "inline";
        const box = well.getBoundingClientRect();
        const length = inline ? box.width : box.height;
        if (length <= 0 || span <= 0) return;
        // No text selection, no mouse events after it, and focus stays put.
        event.preventDefault();
        grip.setPointerCapture(event.pointerId);
        const host = grip.closest<HTMLElement>("[data-widget]") ?? well;
        const touch = event.pointerType !== "mouse";
        const readout = new Readout(host, link.control);
        readout.show(link.control, value, 0);
        readout.place(event.clientX, event.clientY, touch);
        holdRef.current = {
          pointer: event.pointerId,
          touch,
          from: value,
          at: inline ? event.clientX : -event.clientY,
          perUnit: length / span,
          inline,
          moving: false,
          raw: value,
          trail: [],
          readout,
          led: [],
        };
        document.addEventListener("keydown", onEscape, true);
        setHeld(true);
      };
      const up = (event: PointerEvent) => end(event, false);
      const cancel = (event: PointerEvent) => end(event, true);

      grip.addEventListener("pointerdown", start);
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", cancel);
      grip.addEventListener("lostpointercapture", up);
      return () => {
        grip.removeEventListener("pointerdown", start);
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", cancel);
        grip.removeEventListener("lostpointercapture", up);
        document.removeEventListener("keydown", onEscape, true);
        const hold = holdRef.current;
        if (hold) {
          hold.readout?.remove();
          letGo(hold, 0);
          holdRef.current = null;
        }
        if (gripRef.current === grip) gripRef.current = null;
      };
    },
    [lead, letGo],
  );

  return { ref, props: options.grip ? { "data-grip": "" } : {}, held };
}
