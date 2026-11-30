"use client";

import { type RefObject, useEffect, useState } from "react";
import type { Pointed } from "./pointing";

/**
 * The roles a picture part can carry before a share's key and still stand
 * for that share. A split's slot and shortfall are its block; its end label
 * is its row, in the two-row Ledger beside the stacks. A part with any other
 * role (a stack's head, a tick, the equals mark) names no amount.
 */
const shareParts: Readonly<Record<string, Pointed["from"]>> = {
  "slot:": "block",
  "hole:": "block",
  "end:": "row",
};

/** The amount a picture part stands for by its `data-spring`, or null. */
function partOf(spring: string): Pointed | null {
  const colon = spring.indexOf(":");
  if (colon < 0) {
    return spring === "" || spring === "equals"
      ? null
      : { from: "block", key: spring };
  }
  const from = shareParts[spring.slice(0, colon + 1)];
  return from ? { from, key: spring.slice(colon + 1) } : null;
}

/**
 * The part of a Widget an element is in: a control (`data-control`), a
 * Ledger row (`data-ledger-row`, or a split's end label), or a block of the
 * picture (`data-spring` naming an amount). Null for anything else, and for
 * anything outside `root`.
 */
export function pointedAt(
  target: EventTarget | null,
  root: Element,
): Pointed | null {
  if (!(target instanceof Element) || !root.contains(target)) return null;
  const control = target.closest("[data-control]");
  if (control && root.contains(control)) {
    return { from: "control", key: control.getAttribute("data-control") ?? "" };
  }
  const row = target.closest("[data-ledger-row]");
  if (row && root.contains(row)) {
    return { from: "row", key: row.getAttribute("data-ledger-row") ?? "" };
  }
  for (
    let part = target.closest("[data-spring]");
    part && root.contains(part);
    part = part.parentElement?.closest("[data-spring]") ?? null
  ) {
    const pointed = partOf(part.getAttribute("data-spring") ?? "");
    if (pointed) return pointed;
  }
  return null;
}

function same(a: Pointed | null, b: Pointed | null): boolean {
  return a?.from === b?.from && a?.key === b?.key;
}

/** A state setter that keeps the state it has when the next one is the same part. */
function keep(next: Pointed | null) {
  return (now: Pointed | null) => (same(now, next) ? now : next);
}

/**
 * What the Student points at inside the Widget at `root`: a part held down
 * (a block in the hand, a control being moved), else the part under the
 * pointer, else a control with keyboard focus. Hover is an echo for a
 * pointer; focus and a press reach the same parts without one.
 */
export function usePointing(
  root: RefObject<HTMLElement | null>,
): Pointed | null {
  const [held, setHeld] = useState<Pointed | null>(null);
  const [hovered, setHovered] = useState<Pointed | null>(null);
  const [focused, setFocused] = useState<Pointed | null>(null);

  useEffect(() => {
    const widget = root.current;
    if (!widget) return;
    let letGo: (() => void) | null = null;

    const over = (event: PointerEvent) =>
      setHovered(keep(pointedAt(event.target, widget)));
    const out = (event: PointerEvent) => {
      const to = event.relatedTarget;
      if (!(to instanceof Node && widget.contains(to))) setHovered(null);
    };
    const down = (event: PointerEvent) => {
      const part = pointedAt(event.target, widget);
      if (!part) return;
      letGo?.();
      setHeld(keep(part));
      const up = (end: PointerEvent) => {
        if (end.pointerId === event.pointerId) letGo?.();
      };
      letGo = () => {
        document.removeEventListener("pointerup", up, true);
        document.removeEventListener("pointercancel", up, true);
        letGo = null;
        setHeld(null);
      };
      document.addEventListener("pointerup", up, true);
      document.addEventListener("pointercancel", up, true);
    };
    // Focus from the keyboard, or a key pressed in a control: not the focus
    // a click leaves behind on a stepper.
    const focusIn = (event: FocusEvent) => {
      const part = pointedAt(event.target, widget);
      const fromKeyboard =
        event.target instanceof Element &&
        event.target.matches(":focus-visible");
      if (part?.from === "control" && fromKeyboard) setFocused(keep(part));
    };
    const focusOut = () => setFocused(null);
    const keyDown = (event: KeyboardEvent) => {
      const part = pointedAt(event.target, widget);
      if (part?.from === "control") setFocused(keep(part));
    };

    widget.addEventListener("pointerover", over);
    widget.addEventListener("pointerout", out);
    widget.addEventListener("pointerdown", down);
    widget.addEventListener("focusin", focusIn);
    widget.addEventListener("focusout", focusOut);
    widget.addEventListener("keydown", keyDown);
    return () => {
      widget.removeEventListener("pointerover", over);
      widget.removeEventListener("pointerout", out);
      widget.removeEventListener("pointerdown", down);
      widget.removeEventListener("focusin", focusIn);
      widget.removeEventListener("focusout", focusOut);
      widget.removeEventListener("keydown", keyDown);
      letGo?.();
    };
  }, [root]);

  return held ?? hovered ?? focused;
}
