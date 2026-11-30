import type { ControlDef } from "../types";

/** The nearest value the control can take: inside its range, on a step. */
export function snap(value: number, control: ControlDef): number {
  const { min, max, step } = control;
  if (!Number.isFinite(value)) return control.start;
  const steps = Math.round((Math.min(Math.max(value, min), max) - min) / step);
  const snapped = Math.min(min + steps * step, max);
  // Steps such as 0.5 or 0.1 leave float dust; keep the step's own decimals.
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number(snapped.toFixed(decimals));
}

/**
 * A value past either end of a range gives a little, and less the further
 * it goes, never more than `room`: the feel of a block pulled past its end.
 */
export function give(
  value: number,
  min: number,
  max: number,
  room: number,
): number {
  const past = value > max ? value - max : value < min ? value - min : 0;
  if (past === 0 || room <= 0) return Math.min(Math.max(value, min), max);
  const eased = room * (1 - 1 / (Math.abs(past) / room + 1));
  return past > 0 ? max + eased : min - eased;
}

export type DragHold = {
  /** The control's value when the block was picked up. */
  from: number;
  /** Pixels per unit of the scale, measured once when it was picked up. */
  perUnit: number;
  /** Units of the amount per unit of the control. */
  gain: number;
};

/**
 * Where the hand has taken a control: `moved` pixels along the block's axis,
 * up or right positive. The block's edge follows the hand one to one, so the
 * control moves by the pixels over the scale, over the gain.
 */
export function dragValue(hold: DragHold, moved: number): number {
  if (hold.perUnit <= 0 || hold.gain === 0) return hold.from;
  return hold.from + moved / hold.perUnit / hold.gain;
}

/**
 * Where a held block is drawn: the hand's value with a little give past the
 * ends, at most half a step of the control.
 */
export function heldValue(raw: number, control: ControlDef): number {
  return give(raw, control.min, control.max, control.step / 2);
}
