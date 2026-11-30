import type { MovedBy } from "../types";

export type SpringState = { x: number; v: number };
export type SpringConstants = { stiffness: number; damping: number };

/** Firmer under the Student's hand, softer when the Chatbot moves a control. */
export const springs: Readonly<Record<MovedBy, SpringConstants>> = {
  student: { stiffness: 560, damping: 31 },
  chatbot: { stiffness: 250, damping: 24 },
};

/**
 * One step of a damped spring pulling `state.x` toward `target`, by
 * semi-implicit Euler: the speed is updated first, then the position from the
 * new speed. Keep `dt` (seconds) at a frame or less; split a long frame into
 * several steps.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  dt: number,
  { stiffness, damping }: SpringConstants,
): SpringState {
  const v =
    state.v + (-stiffness * (state.x - target) - damping * state.v) * dt;
  return { x: state.x + v * dt, v };
}

/** Close enough to rest that the next frame would not show a difference. */
export function settled(
  state: SpringState,
  target: number,
  range: number,
): boolean {
  return (
    Math.abs(state.x - target) < range * 0.0008 &&
    Math.abs(state.v) < range * 0.01
  );
}
