import { describe, expect, test } from "vitest";
import { runFinanceRule } from "@/widgets/finance-rules";
import { normalShareBelow } from "@/widgets/rules/normal-curve";

// Each reference share was worked out a second way, in python3, as
// 0.5 * math.erfc(-z / math.sqrt(2)), and agrees with
// statistics.NormalDist().cdf(z) to every figure shown. They are written to
// thirteen significant figures or more, and the share must match each to
// within a million-millionth of the reference itself, which in the tails asks
// far more than matching to 1e-12.
function expectShare(z: number, reference: number) {
  expect(Math.abs(normalShareBelow(z) - reference)).toBeLessThanOrEqual(
    1e-12 * reference,
  );
}

describe("the share of a normal curve below a value", () => {
  test("is a half at the middle", () => {
    expect(normalShareBelow(0)).toBe(0.5);
  });

  test("is 84.13% one standard deviation up", () => {
    expectShare(1, 0.841344746068543);
  });

  test("leaves 2.5% above 1.96 standard deviations up, and 2.5% below 1.96 down", () => {
    expectShare(1.96, 0.97500210485178);
    expectShare(-1.96, 0.02499789514822);
  });

  test("is about three in a hundred thousand four standard deviations down", () => {
    expectShare(-4, 3.167124183312e-5);
  });

  test("is about one in a billion six standard deviations down", () => {
    expectShare(-6, 9.865876450377e-10);
  });

  test("keeps its accuracy in each piece of the method, and far into the tail", () => {
    expectShare(0.5, 0.6914624612740131);
    expectShare(-3, 0.0013498980316300957);
    expectShare(-8, 6.22096057427182e-16);
    expectShare(-10, 7.619853024160595e-24);
    expectShare(-20, 2.7536241186063318e-89);
  });

  test("below −z is one less the share below z, across the curve", () => {
    for (let z = 0; z <= 12; z += 0.01) {
      expect(
        Math.abs(normalShareBelow(-z) - (1 - normalShareBelow(z))),
      ).toBeLessThan(1e-15);
    }
  });

  test("rises with the value, from nothing to everything", () => {
    let before = 0;
    for (let z = -12; z <= 12; z += 0.01) {
      const share = normalShareBelow(z);
      expect(share).toBeGreaterThanOrEqual(before);
      before = share;
    }
    expect(before).toBeLessThanOrEqual(1);
  });

  // Corporate Finance's cumulativeNormal rule works the same share out with
  // its own helper, Hart's method as West gives it, inside finance-rules.ts.
  // Two helpers for one curve must give one curve.
  test("agrees with the cumulativeNormal finance rule to twelve decimals from −8 to 8", () => {
    for (let hundredths = -800; hundredths <= 800; hundredths += 1) {
      const z = hundredths / 100;

      expect(runFinanceRule("cumulativeNormal", [z])).toBeCloseTo(
        normalShareBelow(z),
        12,
      );
    }
  });
});
