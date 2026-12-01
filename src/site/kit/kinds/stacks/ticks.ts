import { formatAmount } from "../../sums/format";

/** The steps a scale can be ruled in, within each power of ten. */
const roundSteps = [1, 2, 2.5, 4, 5] as const;

/** How many rules a step puts on a scale, not counting zero. */
function countOf(step: number, scale: { max: number; min: number }): number {
  return Math.floor(scale.max / step) + Math.floor(-scale.min / step);
}

/**
 * The round amounts a picture's rules sit at: three to five of them, one
 * round step apart, from the floor out to the top of the scale, and down to
 * its bottom where it runs below zero. Zero is the floor, never a rule. A
 * step that puts a rule on the end farther from zero is taken first, then
 * the biggest. Where no round step gives three to five, as on a scale too
 * short for three whole steps, the finest that gives no more than five.
 */
export function rulesOf(scale: { max: number; min: number }): number[] {
  const reach = Math.max(scale.max, -scale.min);
  const steps: number[] = [];
  for (let power = 1; power <= reach; power *= 10) {
    for (const each of roundSteps) {
      const step = each * power;
      if (Number.isInteger(step) && step <= reach) steps.push(step);
    }
  }
  if (steps.length === 0) return [];
  const fits = steps.filter((step) => {
    const count = countOf(step, scale);
    return count >= 3 && count <= 5;
  });
  const onEnd = fits.filter((step) => reach % step === 0);
  const step =
    fits.length > 0
      ? Math.max(...(onEnd.length > 0 ? onEnd : fits))
      : Math.min(...steps.filter((each) => countOf(each, scale) <= 5));
  const rules: number[] = [];
  for (let k = Math.ceil(scale.min / step); k * step <= scale.max; k += 1) {
    if (k !== 0) rules.push(k * step);
  }
  return rules;
}

/** An amount printed beside the scale. */
export type Tick = {
  value: number;
  /** As every Widget writes an amount: "12,000", "−10,000", "0". */
  label: string;
  /**
   * Printed under the bars too, where the picture lies down: the first, the
   * middle and the last, and the 0 that every bar starts from.
   */
  under: boolean;
};

/**
 * What the scale prints: the amount at each rule and the 0 at the floor,
 * from the bottom of the scale up. The middle is the one nearest half way.
 */
export function ticksOf(scale: { max: number; min: number }): Tick[] {
  const values = [0, ...rulesOf(scale)].sort((a, b) => a - b);
  const halfway = (scale.max + scale.min) / 2;
  const middle = values.reduce(
    (best, value, index) =>
      Math.abs(value - halfway) < Math.abs(values[best] - halfway)
        ? index
        : best,
    0,
  );
  const last = values.length - 1;
  return values.map((value, index) => ({
    value,
    label: formatAmount(value),
    under: index === 0 || index === middle || index === last || value === 0,
  }));
}
