import { describe, expect, test } from "vitest";
import {
  agreesAtDecimalsWritten,
  readFigure,
  roundTo,
  writeFigure,
} from "@/lesson-plans/figures";

// Whether a Plan may state the worked figure as written.
function agrees(worked: number, written: string) {
  const stated = readFigure(written);
  if (!stated) throw new Error(`"${written}" is not a figure.`);
  return agreesAtDecimalsWritten(worked, stated);
}

describe("a figure a Plan states, at the decimals written", () => {
  test("1.005 may be written as 1.01 or as 1.00, though floating point holds it just below", () => {
    expect(agrees(1.005, "1.01")).toBe(true);
    expect(agrees(1.005, "1.00")).toBe(true);
  });

  test("−2.5 may be written as −3 or as −2", () => {
    expect(agrees(-2.5, "−3")).toBe(true);
    expect(agrees(-2.5, "−2")).toBe(true);
  });

  test("0.1 + 0.2 is 0.3", () => {
    expect(agrees(0.1 + 0.2, "0.3")).toBe(true);
  });

  test("10,500 is wrong when the rules give 10,125", () => {
    expect(agrees(10_125, "10,500")).toBe(false);
  });

  test("26.5% is wrong for 26.44 and right for 26.46", () => {
    expect(agrees(26.44, "26.5%")).toBe(false);
    expect(agrees(26.46, "26.5%")).toBe(true);
  });

  test("a figure one off in its last decimal is wrong", () => {
    expect(agrees(1.005, "1.02")).toBe(false);
    expect(agrees(1.005, "0.99")).toBe(false);
    expect(agrees(1_210 / 1.2 ** 2, "840.28")).toBe(true);
    expect(agrees(1_210 / 1.2 ** 2, "840.27")).toBe(false);
    expect(agrees(1_210 / 1.2 ** 2, "840.3")).toBe(true);
  });

  test("passes every figure the rounding check it replaced passed, so stored Plans still read", () => {
    const roundingCheckPasses = (worked: number, written: string) => {
      const stated = readFigure(written);
      return (
        stated !== undefined &&
        Math.abs(roundTo(worked, stated.decimals) - stated.value) <= 1e-9
      );
    };
    const refused: string[] = [];
    for (let step = -20_000; step <= 20_000; step += 29) {
      for (const worked of [step / 1_000, step / 8, step * 12.345]) {
        for (let decimals = 0; decimals <= 4; decimals++) {
          const written = writeFigure(worked, { decimals });
          if (roundingCheckPasses(worked, written) && !agrees(worked, written))
            refused.push(`${worked} written as ${written}`);
        }
      }
    }
    expect(refused).toEqual([]);
  });
});
