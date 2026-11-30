import type { Amount } from "../../types";

/** Where one amount sits on the scale, as fractions of the whole scale. */
export type Placed = {
  key: string;
  /** Its bottom edge, from the floor: below zero is negative. */
  o: number;
  /** Its size, never below zero. */
  v: number;
  /** A negative amount: a hole, never a solid block. */
  hole: boolean;
  /** A solid block whose base has sunk under the floor. */
  sunk: boolean;
};

export type LaidStack = {
  parts: readonly Placed[];
  /** The top of the stack, from the floor: its total. */
  top: number;
  /** How far the base has sunk under the floor, as a size. */
  base: number;
  /** Whether the stack holds a hole, which then stands beside it. */
  holed: boolean;
};

/**
 * Lays one stack's signed amounts on a scale of `span`. Negative amounts sink
 * the base; positive ones stack up from it, so the stack's top is its total
 * and two sides that balance stay level. Each negative amount is a hole, as
 * tall as the amount, standing beside the sunk part between the base and the
 * floor.
 */
export function layStack(
  amounts: readonly Pick<Amount, "key" | "value">[],
  span: number,
): LaidStack {
  const sunk = amounts.reduce(
    (sum, a) => (a.value < 0 ? sum + a.value : sum),
    0,
  );
  let solid = sunk;
  let hole = sunk;
  const parts = amounts.map(({ key, value }) => {
    const v = Math.abs(value) / span;
    if (value < 0) {
      const o = hole / span;
      hole -= value;
      return { key, o, v, hole: true, sunk: false };
    }
    const o = solid / span;
    solid += value;
    return { key, o, v, hole: false, sunk: o < 0 };
  });
  return {
    parts,
    top: solid / span,
    base: -sunk / span,
    holed: sunk < 0,
  };
}

/** Where the floor sits, up from the bottom of the scale. */
export function floorOf(scale: { max: number; min: number }): number {
  return (0 - scale.min) / (scale.max - scale.min);
}
