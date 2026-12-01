import type { MovedBy } from "../types";

export type SpringState = { x: number; v: number };
export type SpringConstants = { stiffness: number; damping: number };

/**
 * Firmer under the Student's hand, softer when the Chatbot moves a control.
 * Both are damped so that neither bounces: each passes its mark by under
 * 0.3%, so a block is placed, not dropped.
 */
export const springs: Readonly<Record<MovedBy, SpringConstants>> = {
  student: { stiffness: 560, damping: 43 },
  chatbot: { stiffness: 250, damping: 28 },
};

/** The longest single step `advance` takes, in seconds. */
export const subStep = 1 / 240;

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

/** A frame of `dt` seconds, in steps of at most `subStep`. */
export function advance(
  state: SpringState,
  target: number,
  dt: number,
  constants: SpringConstants,
): SpringState {
  let next = state;
  let left = Math.max(0, dt);
  while (left > 1e-9) {
    const step = Math.min(left, subStep);
    next = stepSpring(next, target, step, constants);
    left -= step;
  }
  return next;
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

/**
 * Seconds a spring takes to come within `within` of the whole move and stay
 * there, starting still. For timing what waits on a spring, such as how long
 * the Chatbot's hand stays on a control.
 */
export function settleTime(constants: SpringConstants, within = 0.01): number {
  let state: SpringState = { x: 0, v: 0 };
  let last = 0;
  for (let t = 0; t < 3; t += subStep) {
    state = stepSpring(state, 1, subStep, constants);
    if (Math.abs(state.x - 1) >= within) last = t + subStep;
  }
  return last;
}
