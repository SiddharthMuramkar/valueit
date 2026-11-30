import { describe, expect, test } from "vitest";
import { registry } from "@/site/kit/registry";
import {
  formatAmount,
  formatControl,
  formatIn,
  formatSigned,
} from "@/site/kit/sums/format";
import { dotStep, fractions } from "@/site/kit/sums/fractions";
import {
  changedKeys,
  gripsOf,
  linksOf,
  resolveLit,
  startValues,
} from "@/site/kit/sums/links";
import { snap } from "@/site/kit/sums/snap";
import { settled, springs, stepSpring } from "@/site/kit/sums/spring";
import type { ControlDef } from "@/site/kit/types";
import { pictureOf } from "./helpers";

const control = (min: number, max: number, step: number): ControlDef => ({
  key: "x",
  label: "X",
  phrase: "x",
  min,
  max,
  step,
  start: min,
});

describe("snap", () => {
  test("keeps a value inside the range", () => {
    expect(snap(-500, control(0, 8_000, 1_000))).toBe(0);
    expect(snap(9_999, control(0, 8_000, 1_000))).toBe(8_000);
  });

  test("puts a value on the nearest step, counted from the bottom of the range", () => {
    expect(snap(5_499, control(0, 8_000, 1_000))).toBe(5_000);
    expect(snap(5_500, control(0, 8_000, 1_000))).toBe(6_000);
    expect(snap(4_740, control(4_000, 8_000, 500))).toBe(4_500);
  });

  test("leaves no float dust on fractional steps", () => {
    expect(snap(0.30000000000000004, control(0, 1, 0.1))).toBe(0.3);
    expect(snap(0.7, control(0, 1, 0.1))).toBe(0.7);
  });

  test("falls back to the start for something that is not a figure", () => {
    expect(snap(Number.NaN, control(4_000, 8_000, 1_000))).toBe(4_000);
  });
});

describe("formatAmount", () => {
  test("groups thousands with commas, whatever the language", () => {
    expect(formatAmount(0)).toBe("0");
    expect(formatAmount(500)).toBe("500");
    expect(formatAmount(11_000)).toBe("11,000");
    expect(formatAmount(1_234_567)).toBe("1,234,567");
  });

  test("writes a true minus sign below zero, and never a minus zero", () => {
    expect(formatAmount(-1_000)).toBe("−1,000");
    expect(formatAmount(-6_000)).toBe("−6,000");
    expect(formatAmount(-0)).toBe("0");
    expect(formatAmount(-0.001)).toBe("0");
  });

  test("shows cents only when there are some", () => {
    expect(formatAmount(10_462.5)).toBe("10,462.50");
    expect(formatAmount(-3_487.5)).toBe("−3,487.50");
    expect(formatAmount(10_425)).toBe("10,425");
  });

  test("adds the unit's word where it takes one", () => {
    expect(formatIn("dollars", 11_000)).toBe("11,000");
    expect(formatIn("lessons", 12)).toBe("12 Lessons");
    expect(formatIn("lessons", 1)).toBe("1 Lesson");
    expect(formatIn("minutes", 25)).toBe("25 minutes");
  });

  test("writes a control's value as its output shows it", () => {
    expect(formatControl({ ...control(0, 20, 1), percent: true }, 10)).toBe(
      "10%",
    );
    expect(
      formatControl(
        { ...control(0, 1, 1), options: ["What it cost", "Today's estimate"] },
        1,
      ),
    ).toBe("Today's estimate");
    expect(formatSigned(12_500)).toBe("+12,500");
    expect(formatSigned(-3_000)).toBe("−3,000");
  });
});

describe("stepSpring", () => {
  for (const [who, constants] of Object.entries(springs)) {
    test(`settles on its target under the ${who}'s hand`, () => {
      let state = { x: 0, v: 0 };
      let frames = 0;
      while (!settled(state, 1, 1) && frames < 600) {
        for (let sub = 0; sub < 4; sub++) {
          state = stepSpring(state, 1, 1 / 240, constants);
        }
        frames++;
      }
      expect(frames).toBeLessThan(90);
      expect(state.x).toBeCloseTo(1, 2);
    });
  }

  test("lands a hair past its target before settling, as a damped spring does", () => {
    let state = { x: 0, v: 0 };
    let furthest = 0;
    for (let step = 0; step < 240; step++) {
      state = stepSpring(state, 1, 1 / 240, springs.student);
      furthest = Math.max(furthest, state.x);
    }
    expect(furthest).toBeGreaterThan(1);
    expect(furthest).toBeLessThan(1.1);
  });

  test("updates the speed before the position", () => {
    expect(
      stepSpring({ x: 0, v: 0 }, 1, 0.01, { stiffness: 100, damping: 0 }),
    ).toEqual({ x: 0.01, v: 1 });
  });
});

describe("fractions", () => {
  test("stands parts on the floor one on another, as fractions of the scale", () => {
    const laid = fractions(
      [
        { key: "cash", value: 2_000 },
        { key: "cart", value: 4_000 },
        { key: "machine", value: 5_000 },
      ],
      16_000,
    );
    expect(laid.floor).toBe(0);
    expect(laid.parts.map(({ o, v }) => [o, v])).toEqual([
      [0, 2_000 / 16_000],
      [2_000 / 16_000, 4_000 / 16_000],
      [6_000 / 16_000, 5_000 / 16_000],
    ]);
    expect(laid.top).toBe(11_000 / 16_000);
  });

  test("hangs parts below zero under the floor", () => {
    const laid = fractions(
      [
        { key: "equity", value: -1_000 },
        { key: "owes", value: 5_000 },
      ],
      16_000,
      -1_000,
    );
    expect(laid.floor).toBe(1 / 17);
    expect(laid.parts[0]).toEqual({
      key: "equity",
      o: -1 / 17,
      v: 1 / 17,
      below: true,
    });
    expect(laid.parts[1]).toEqual({
      key: "owes",
      o: 0,
      v: 5 / 17,
      below: false,
    });
    expect(laid.top).toBe(5 / 17);
    expect(laid.bottom).toBe(1 / 17);
  });

  test("puts a row of dots at each step of the finest control, at most twenty rows", () => {
    const def = registry["balance-sheet"];
    const grips = gripsOf(def, startValues(def));
    expect(dotStep(grips, 17_000)).toBe(1_000);
    expect(dotStep({}, 49)).toBe(5);
    expect(dotStep({}, 25)).toBe(5);
  });
});

describe("which amounts move together", () => {
  const def = registry["balance-sheet"];

  test("the loan moves the machine and the debt, and leaves Left for Maya", () => {
    const links = linksOf(def);
    expect(links.loan).toEqual([
      { key: "machine", gain: 1 },
      { key: "owes", gain: 1 },
    ]);
    expect(links.own).toEqual([
      { key: "cash", gain: 1 },
      { key: "equity", gain: 1 },
    ]);
    expect(links.lost).toEqual([
      { key: "machine", gain: -1 },
      { key: "equity", gain: -1 },
    ]);
  });

  test("a block grabs the first control on show that moves it; the cart never moves", () => {
    const grips = gripsOf(def, startValues(def));
    expect(grips.machine.control.key).toBe("loan");
    expect(grips.owes.control.key).toBe("loan");
    expect(grips.cash.control.key).toBe("own");
    expect(grips.equity.control.key).toBe("own");
    expect(grips.cart).toBeUndefined();

    const loanOnly = gripsOf(def, startValues(def), [def.controls[0]]);
    expect(Object.keys(loanOnly).sort()).toEqual(["machine", "owes"]);
  });

  test("sees which amounts changed between two pictures", () => {
    expect([
      ...changedKeys(
        pictureOf("balance-sheet"),
        pictureOf("balance-sheet", { loan: 6_000 }),
      ),
    ]).toEqual(["machine", "owes"]);
    expect(changedKeys(null, pictureOf("balance-sheet")).size).toBe(0);
  });

  test("lights amounts by key, by concept across cases, and by the control that moves them", () => {
    expect([...resolveLit(def, startValues(def), ["loan"])].sort()).toEqual([
      "machine",
      "owes",
    ]);
    const machines = registry["two-machines"];
    expect([
      ...resolveLit(machines, startValues(machines), ["equity"]),
    ]).toEqual(["top.equity", "often.equity"]);
    expect(resolveLit(def, startValues(def), []).size).toBe(0);
  });
});
