// Every picture fits its Widget's scale at every value tried, and the
// balance sheet balances at every value it can reach.

import { describe, expect, test } from "vitest";
import { registry } from "@/site/kit/registry";
import { fractions } from "@/site/kit/sums/fractions";
import { amountsOf, scaledAmountsOf } from "@/site/kit/sums/links";
import type { Picture, StacksPicture, WidgetDef } from "@/site/kit/types";
import { reachable } from "./helpers";

function stacksIn(picture: Picture): StacksPicture[] {
  switch (picture.kind) {
    case "stacks":
      return [picture];
    case "bridge":
      return [picture.sheets.before, picture.sheets.after];
    case "switch":
      return [picture.sheet];
    case "side-by-side":
      return picture.cases.flatMap((each) =>
        each.picture.kind === "stacks" ? [each.picture] : [],
      );
    default:
      return [];
  }
}

const eps = 1e-9;

describe.each(Object.values(registry).map((def) => [def.id, def] as const))(
  "%s",
  (_, def: WidgetDef) => {
    const tried = reachable(def);

    test("draws every amount inside its scale", () => {
      for (const values of tried) {
        const picture = def.model(values);
        for (const amount of scaledAmountsOf(picture)) {
          expect(amount.value, amount.key).toBeGreaterThanOrEqual(def.scaleMin);
          expect(amount.value, amount.key).toBeLessThanOrEqual(def.scaleMax);
        }
        for (const sheet of stacksIn(picture)) {
          for (const stack of sheet.stacks) {
            const laid = fractions(stack.amounts, def.scaleMax, def.scaleMin);
            expect(laid.top, stack.key).toBeLessThanOrEqual(
              1 - laid.floor + eps,
            );
            expect(laid.bottom, stack.key).toBeLessThanOrEqual(
              laid.floor + eps,
            );
          }
        }
        if (picture.kind === "bridge") {
          let at = picture.start.value;
          for (const step of picture.steps) {
            at += step.value;
            expect(at).toBeGreaterThanOrEqual(def.scaleMin);
            expect(at).toBeLessThanOrEqual(def.scaleMax);
          }
        }
      }
    });

    test("names each amount once, with a figure", () => {
      for (const values of tried.slice(0, 50)) {
        const amounts = amountsOf(def.model(values));
        const keys = amounts.map((each) => each.key);
        expect(new Set(keys).size).toBe(keys.length);
        for (const each of amounts) {
          expect(Number.isFinite(each.value), each.key).toBe(true);
          expect(each.name.length, each.key).toBeGreaterThan(0);
        }
      }
    });

    test("stacks that balance do balance", () => {
      for (const values of tried) {
        for (const sheet of stacksIn(def.model(values))) {
          if (!sheet.equal) continue;
          const [left, right] = sheet.stacks;
          const sum = (stack: typeof left) =>
            stack.amounts.reduce((total, each) => total + each.value, 0);
          expect(sum(left)).toBeCloseTo(left.total, 6);
          expect(sum(right)).toBeCloseTo(right.total, 6);
          expect(left.total).toBeCloseTo(right.total, 6);
        }
      }
    });

    test("uses the scale it needs, and no more", () => {
      let highest = Number.NEGATIVE_INFINITY;
      let lowest = Number.POSITIVE_INFINITY;
      for (const values of tried) {
        const picture = def.model(values);
        for (const amount of scaledAmountsOf(picture)) {
          highest = Math.max(highest, amount.value);
          lowest = Math.min(lowest, amount.value);
        }
        for (const sheet of stacksIn(picture)) {
          for (const stack of sheet.stacks) {
            const laid = fractions(stack.amounts, 1, 0);
            highest = Math.max(highest, laid.top);
            lowest = Math.min(lowest, -laid.bottom);
          }
        }
      }
      expect(highest).toBe(def.scaleMax);
      expect(Math.min(lowest, 0) || 0).toBe(def.scaleMin);
    });
  },
);

test("the balance sheet balances for every value its controls can reach", () => {
  const def = registry["balance-sheet"];
  const every = reachable(def, Number.POSITIVE_INFINITY);
  expect(every).toHaveLength(9 * 5 * 11);
  for (const values of every) {
    const picture = def.model(values);
    if (picture.kind !== "stacks") throw new Error("not stacks");
    const [owns, owesAndLeft] = picture.stacks;
    expect(owns.total, JSON.stringify(values)).toBe(owesAndLeft.total);
  }
});
