// Every picture fits its Widget's scale at every value tried, and the
// balance sheet balances at every value it can reach. The scale a Student
// reads (§7.3): a few rules at round amounts, each printed.

import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { rulesOf, ticksOf } from "@/site/kit/kinds/stacks/ticks";
import { registry } from "@/site/kit/registry";
import { fractions } from "@/site/kit/sums/fractions";
import { amountsOf, scaledAmountsOf } from "@/site/kit/sums/links";
import type {
  Picture,
  StacksPicture,
  WidgetDef,
  WidgetId,
} from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";
import { readSource, repoRoot } from "../content/source-scan";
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

describe("the rules a Student reads amounts off", () => {
  test("a scale to 12,000 is ruled at 4,000, 8,000 and 12,000", () => {
    expect(rulesOf({ max: 12_000, min: 0 })).toEqual([4_000, 8_000, 12_000]);
  });

  test("a step that ends on the top of the scale wins over a bigger one", () => {
    expect(rulesOf({ max: 16_000, min: 0 })).toEqual([
      4_000, 8_000, 12_000, 16_000,
    ]);
    expect(rulesOf({ max: 20_000, min: 0 })).toEqual([
      5_000, 10_000, 15_000, 20_000,
    ]);
  });

  test("where no round step reaches the top, the biggest that still gives three", () => {
    // The hero's balance sheet, the bank loan its one control: up to 14,000.
    expect(rulesOf({ max: 14_000, min: 0 })).toEqual([4_000, 8_000, 12_000]);
    // The switch: up to 19,500.
    expect(rulesOf({ max: 19_500, min: 0 })).toEqual([5_000, 10_000, 15_000]);
  });

  test("a scale that runs below zero is ruled on both sides of the floor", () => {
    expect(rulesOf({ max: 36_500, min: -23_000 })).toEqual([
      -20_000, -10_000, 10_000, 20_000, 30_000,
    ]);
    // The balance sheet's 1,000 below zero is less than a step.
    expect(rulesOf({ max: 16_000, min: -1_000 })).toEqual([
      4_000, 8_000, 12_000, 16_000,
    ]);
  });

  test("a scale mostly below zero is ruled out to its far end", () => {
    expect(rulesOf({ max: 1_000, min: -16_000 })).toEqual([
      -16_000, -12_000, -8_000, -4_000,
    ]);
  });

  test.each(Object.values(registry).map((def) => [def.id, def] as const))(
    "%s: three to five, evenly spaced, inside its scale",
    (_, def) => {
      const scale = { max: def.scaleMax, min: def.scaleMin };
      const rules = rulesOf(scale);
      expect(rules.length).toBeGreaterThanOrEqual(3);
      expect(rules.length).toBeLessThanOrEqual(5);
      expect(rules).not.toContain(0);
      const step = Math.min(...rules.map(Math.abs));
      for (const at of rules) {
        expect(Math.abs(at) % step).toBe(0);
        expect(at).toBeGreaterThanOrEqual(scale.min);
        expect(at).toBeLessThanOrEqual(scale.max);
      }
    },
  );

  test("a scale too short for three whole steps takes what fits; an empty one has none", () => {
    expect(rulesOf({ max: 2, min: 0 })).toEqual([1, 2]);
    expect(rulesOf({ max: 0, min: 0 })).toEqual([]);
  });

  test("where no round step gives three to five, it takes fewer rules, never more than five", () => {
    // Steps of 2 would give six rules, of 4 two: two it is.
    expect(rulesOf({ max: 7, min: -7 })).toEqual([-4, 4]);
  });
});

describe("the amounts printed at the rules", () => {
  const labels = (scale: { max: number; min: number }) =>
    ticksOf(scale).map((tick) => tick.label);

  test("each rule's amount as every Widget writes one, and the 0 at the floor", () => {
    expect(labels({ max: 16_000, min: -1_000 })).toEqual([
      "0",
      "4,000",
      "8,000",
      "12,000",
      "16,000",
    ]);
  });

  test("lying down, under the bars: the first, the middle and the last", () => {
    const under = (scale: { max: number; min: number }) =>
      ticksOf(scale)
        .filter((tick) => tick.under)
        .map((tick) => tick.label);
    expect(under({ max: 16_000, min: -1_000 })).toEqual([
      "0",
      "8,000",
      "16,000",
    ]);
    // The middle is the one nearest half way: 8,000 on a scale to 14,000.
    expect(under({ max: 14_000, min: 0 })).toEqual(["0", "8,000", "12,000"]);
    // Every bar starts at the floor, so its 0 is printed wherever it falls.
    expect(under({ max: 36_500, min: -23_000 })).toEqual([
      "−20,000",
      "0",
      "10,000",
      "30,000",
    ]);
  });

  test("below zero with a true minus, from the bottom of the scale up", () => {
    expect(labels({ max: 36_500, min: -23_000 })).toEqual([
      "−20,000",
      "−10,000",
      "0",
      "10,000",
      "20,000",
      "30,000",
    ]);
  });
});

/**
 * The amounts each of a Widget's scales prints, in order: standing (in the
 * gutter) and lying (under the bars), one list per scale drawn.
 */
function printed(id: WidgetId, controls?: readonly string[]) {
  const markup = renderToStaticMarkup(createElement(Widget, { id, controls }));
  const scales = (where: "standing" | "lying") =>
    [
      ...markup.matchAll(
        new RegExp(`<div[^>]*data-scale="${where}"[^>]*>(.*?)</div>`, "g"),
      ),
    ].map((scale) =>
      [...scale[1].matchAll(/>([^<>]+)<\/span>/g)].map((each) => each[1]),
    );
  return { standing: scales("standing"), lying: scales("lying") };
}

describe("the scale as each Widget draws it", () => {
  test("no picture draws a dot grid or a dotted line any more", () => {
    const pictures = ["src/site/kit/kinds", "src/site/kit/parts"].flatMap(
      (folder) =>
        readdirSync(join(repoRoot, folder), {
          recursive: true,
          withFileTypes: true,
        })
          .filter((entry) => entry.isFile() && entry.name.endsWith(".css"))
          .map((entry) =>
            relative(repoRoot, join(entry.parentPath, entry.name)),
          ),
    );
    expect(pictures.length).toBeGreaterThan(10);
    for (const file of pictures) {
      const css = readSource(file).replace(/\/\*[\s\S]*?\*\//g, "");
      expect(css, file).not.toMatch(/radial-gradient|--color-dot|\bdotted\b/);
    }
  });

  test("the balance sheet prints each rule's amount standing, and three lying down", () => {
    expect(printed("balance-sheet")).toEqual({
      standing: [["0", "4,000", "8,000", "12,000", "16,000"]],
      lying: [["0", "8,000", "16,000"]],
    });
  });

  test("the payment-order split prints the scale its two stacks share", () => {
    expect(printed("sale-split")).toEqual({
      standing: [["0", "5,000", "10,000", "15,000", "20,000"]],
      lying: [["0", "10,000", "20,000"]],
    });
  });

  test("the switch prints the scale under its two stacks", () => {
    expect(printed("cost-or-estimate")).toEqual({
      standing: [["0", "5,000", "10,000", "15,000"]],
      lying: [["0", "10,000", "15,000"]],
    });
  });

  test("side by side, two sheets on one scale print it once each way: the first standing, the last lying down", () => {
    // The scale reaches 16,000: a buyer's price runs from the machine's base.
    expect(printed("two-machines")).toEqual({
      standing: [["0", "4,000", "8,000", "12,000", "16,000"], []],
      lying: [["0", "8,000", "16,000"]],
    });
  });

  test.each([
    "course-scale",
    "lesson-minutes",
    "year-step-down",
    "cash-bridge",
  ] as const)("%s prints its own figures, and no scale", (id) => {
    const { standing, lying } = printed(id);
    expect([...standing.flat(), ...lying.flat()]).toEqual([]);
  });

  test("its scale is what the controls on show can reach", () => {
    // The bank loan alone takes both sides from 6,000 to 14,000.
    expect(printed("balance-sheet", ["loan"]).standing).toEqual([
      ["0", "4,000", "8,000", "12,000"],
    ]);
  });
});
