import type { Grip } from "../types";

/** Where a part sits on the scale, each as a fraction of the whole scale. */
export type PartFraction = {
  key: string;
  /** Its near edge, measured from the floor: above zero up, below zero down. */
  o: number;
  /** Its size, never below zero. */
  v: number;
  below: boolean;
};

export type Fractions = {
  parts: readonly PartFraction[];
  /** The far edge of what stands on the floor. */
  top: number;
  /** The far edge of what hangs below it, as a size below the floor. */
  bottom: number;
  /** Where the floor sits, up from the bottom of the scale. */
  floor: number;
};

/**
 * Lays parts on one scale that runs from `scaleMin` (zero or below) to
 * `scaleMax`. Parts at or above zero stand on the floor, one on another, in
 * order; parts below zero hang under it, one under another. A part's far
 * edge is `floor + o + v` (standing) or `floor + o` going down (hanging):
 * in CSS, its bottom is `(floor + o) * 100%` and its height `v * 100%`.
 */
export function fractions(
  parts: readonly { key: string; value: number }[],
  scaleMax: number,
  scaleMin = 0,
): Fractions {
  const span = scaleMax - scaleMin;
  let up = 0;
  let down = 0;
  const laid = parts.map(({ key, value }) => {
    const v = Math.abs(value) / span;
    if (value >= 0) {
      const o = up;
      up += v;
      return { key, o, v, below: false };
    }
    down += v;
    return { key, o: -down, v, below: true };
  });
  return { parts: laid, top: up, bottom: down, floor: (0 - scaleMin) / span };
}

/**
 * The amount between two rows of dots behind the stacks: one step of the
 * finest control on show, as the block moves; without controls, a round
 * step. Doubled until there are at most 20 rows.
 */
export function dotStep(grips: Readonly<Record<string, Grip>>, span: number) {
  const moved = Object.values(grips).map(({ control, gain }) =>
    Math.abs(control.step * gain),
  );
  let step =
    moved.length > 0
      ? Math.min(...moved)
      : ([1, 2, 5, 10, 20, 50, 100, 200, 500, 1_000].find(
          (round) => span / round <= 12,
        ) ?? span / 10);
  while (span / step > 20) step *= 2;
  return step;
}
