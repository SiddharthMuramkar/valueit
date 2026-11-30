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

// The figure that is so many units of its last decimal, written as a Plan
// writes it, without commas.
function figureOf(units: bigint, decimals: number) {
  const digits = (units < 0n ? -units : units)
    .toString()
    .padStart(decimals + 1, "0");
  const figure =
    decimals === 0
      ? digits
      : `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
  return units < 0n ? `−${figure}` : figure;
}

function statedValue(written: string) {
  const stated = readFigure(written);
  if (!stated) throw new Error(`"${written}" is not a figure.`);
  return stated.value;
}

// The double so many places away from a figure, in its last binary digit.
function doubleAway(figure: number, places: number) {
  const double = new Float64Array([figure]);
  new BigInt64Array(double.buffer)[0] += BigInt(places);
  return double[0];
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

  test("a figure just past a half is wrong rounded the other way", () => {
    expect(agrees(2.500_000_000_1, "3")).toBe(true);
    expect(agrees(2.500_000_000_1, "2")).toBe(false);
    expect(agrees(-2.500_000_000_1, "−2")).toBe(false);
    expect(agrees(840.285_000_000_4, "840.29")).toBe(true);
    expect(agrees(840.285_000_000_4, "840.28")).toBe(false);
  });

  test("a figure one unit off is wrong however many figures it has", () => {
    expect(agrees(1e12, "1,000,000,000,001")).toBe(false);
    expect(agrees(0.123_456_789, "0.123456788")).toBe(false);

    const misread: string[] = [];
    for (let decimals = 0; decimals <= 10; decimals++) {
      for (let digits = 1; digits <= 14; digits++) {
        const top = 10n ** BigInt(digits);
        for (const units of [top / 10n + 1n, top / 2n + 3n, top - 2n]) {
          for (const sign of [1n, -1n]) {
            const written = figureOf(sign * units, decimals);
            const worked = statedValue(written);
            if (!agrees(worked, written)) misread.push(`${written} refused`);
            for (const off of [
              figureOf(sign * (units - 1n), decimals),
              figureOf(sign * (units + 1n), decimals),
            ]) {
              if (agrees(worked, off))
                misread.push(`${off} passed for ${written}`);
            }
          }
        }
      }
    }
    expect(misread).toEqual([]);
  });

  test("passes every figure the rounding check it replaced passed, so stored Plans still read", () => {
    const roundingCheckPasses = (worked: number, written: string) => {
      const stated = readFigure(written);
      return (
        stated !== undefined &&
        Math.abs(roundTo(worked, stated.decimals) - stated.value) <= 1e-9
      );
    };
    const worked: { figure: number; decimals: number }[] = [];
    for (let step = -20_000; step <= 20_000; step += 29) {
      for (const figure of [step / 1_000, step / 8, step * 12.345]) {
        for (let decimals = 0; decimals <= 4; decimals++)
          worked.push({ figure, decimals });
      }
    }
    // Only near a half can the rounding check's own figure fail this one, so
    // take the doubles nearest halves, at up to eight decimals: from nine, the
    // rounding check's 1e-9 slack passed figures wrong at their decimals.
    for (let decimals = 0; decimals <= 8; decimals++) {
      for (const units of [0n, 1n, 2n, 12n, 1_004n, 123_456n, 99_999_999n]) {
        const half = statedValue(figureOf(10n * units + 5n, decimals + 1));
        for (let places = -16; places <= 16; places++) {
          for (const sign of [1, -1])
            worked.push({ figure: sign * doubleAway(half, places), decimals });
        }
      }
    }
    const refused: string[] = [];
    for (const { figure, decimals } of worked) {
      const written = writeFigure(figure, { decimals });
      if (roundingCheckPasses(figure, written) && !agrees(figure, written))
        refused.push(`${figure} written as ${written}`);
    }
    expect(refused).toEqual([]);
  });
});
