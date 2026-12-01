// The kit's motion in its parts: the springs, the curves, the drag's
// arithmetic, the order things land in, and how long the Chatbot's hand stays.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { landing } from "@/site/kit/motion/arrival";
import { handHoldMs } from "@/site/kit/motion/useChatbotHand";
import { registry } from "@/site/kit/registry";
import { dragValue, give, heldValue, snap } from "@/site/kit/sums/snap";
import {
  advance,
  type SpringConstants,
  type SpringState,
  settled,
  settleTime,
  springs,
  subStep,
} from "@/site/kit/sums/spring";

/** Run a spring from 0 to 1 at 60 frames a second until it settles. */
function run(constants: SpringConstants, from: SpringState = { x: 0, v: 0 }) {
  let state = from;
  let frames = 0;
  let peak = state.x;
  while (!settled(state, 1, 1) && frames < 600) {
    state = advance(state, 1, 1 / 60, constants);
    peak = Math.max(peak, state.x);
    frames += 1;
  }
  return { ms: (frames * 1000) / 60, peak, state };
}

/**
 * How far past its mark a spring goes on a move from 0 to 1, as a fraction of
 * the move: a second at 60 frames a second, without stopping where the loop
 * would call it settled.
 */
function overshoot(constants: SpringConstants): number {
  let state: SpringState = { x: 0, v: 0 };
  let peak = 0;
  for (let frame = 0; frame < 60; frame += 1) {
    state = advance(state, 1, 1 / 60, constants);
    peak = Math.max(peak, state.x);
  }
  return peak - 1;
}

describe("springs", () => {
  test("the Student's spring is firm: it settles within 400 ms and passes its mark by under 0.3%", () => {
    const { ms } = run(springs.student);
    // Within 1% of the move by 400 ms; the loop stops a little later.
    expect(settleTime(springs.student)).toBeLessThanOrEqual(0.4);
    expect(ms).toBeLessThanOrEqual(520);
    // A block placed, not dropped (docs/design-spec.md §4.5).
    expect(overshoot(springs.student)).toBeGreaterThan(0);
    expect(overshoot(springs.student)).toBeLessThan(0.003);
  });

  test("the Chatbot's spring is softer and slower, and also passes its mark by under 0.3%", () => {
    const student = run(springs.student);
    const chatbot = run(springs.chatbot);
    expect(chatbot.ms).toBeGreaterThan(student.ms);
    expect(settleTime(springs.chatbot)).toBeGreaterThan(0.3);
    expect(settleTime(springs.chatbot)).toBeLessThan(0.7);
    expect(overshoot(springs.chatbot)).toBeGreaterThan(0);
    expect(overshoot(springs.chatbot)).toBeLessThan(0.003);
    // Damped to 43 and 28, neither spring bounces. The Student's is now the
    // nearer to critical damping (a damping ratio of 0.91 against 0.89), so
    // the Chatbot's overshoot is no longer the smaller one.
    expect(overshoot(springs.chatbot)).toBeGreaterThan(
      overshoot(springs.student),
    );
  });

  test("a long frame is cut into steps no longer than 1/240 s", () => {
    const once = advance({ x: 0, v: 0 }, 1, 1 / 30, springs.student);
    let stepped: SpringState = { x: 0, v: 0 };
    for (let i = 0; i < 8; i += 1) {
      stepped = advance(stepped, 1, subStep, springs.student);
    }
    expect(once.x).toBeCloseTo(stepped.x, 10);
  });

  test("released at speed, it still comes to rest on the target", () => {
    const { state } = run(springs.student, { x: 0.8, v: 6 });
    expect(state.x).toBeCloseTo(1, 3);
  });

  test("the hand stays until the soft spring is still", () => {
    expect(handHoldMs).toBe(Math.round(settleTime(springs.chatbot) * 1000));
    expect(handHoldMs).toBeGreaterThanOrEqual(300);
    expect(handHoldMs).toBeLessThanOrEqual(700);
  });
});

const repoRoot = join(import.meta.dirname, "../../../..");
const read = (file: string) => readFileSync(join(repoRoot, file), "utf8");

/** Every stylesheet and script under `folder`, from the repo root. */
function sourceFiles(folder: string): string[] {
  return readdirSync(join(repoRoot, folder), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && /\.(?:css|tsx?)$/.test(entry.name))
    .map((entry) => relative(repoRoot, join(entry.parentPath, entry.name)));
}

describe("curves", () => {
  test("nothing overshoots on arrival: --ease-spring is retired, and the soft spring stays", () => {
    // The token, or the utility Tailwind would make of it; not the soft one.
    const spring = /(?<![\w-])(?:--)?ease-spring(?![\w-])/;
    expect(sourceFiles("src")).toContain("src/styles/royal.css");
    expect(
      sourceFiles("src").filter((file) => spring.test(read(file))),
    ).toEqual([]);
    expect(read("src/styles/royal.css")).toMatch(/--ease-spring-soft:/);
  });
});

describe("dragging a block", () => {
  const def = registry["balance-sheet"];
  const loan = def.controls[0];
  const span = def.scaleMax - def.scaleMin;

  test("the hand moves the control one to one with the scale", () => {
    // A well 340 px tall holds the whole scale; the loan moves its block 1:1.
    const hold = { from: 5_000, perUnit: 340 / span, gain: 1 };
    expect(dragValue(hold, 0)).toBe(5_000);
    expect(dragValue(hold, 340 / span) - 5_000).toBeCloseTo(1, 9);
    expect(snap(dragValue(hold, (1_000 * 340) / span), loan)).toBe(6_000);
    expect(snap(dragValue(hold, (2_499 * 340) / span), loan)).toBe(7_000);
    expect(snap(dragValue(hold, (-5_400 * 340) / span), loan)).toBe(0);
  });

  test("a block that shrinks as its control grows moves the other way", () => {
    const hold = { from: 2_000, perUnit: 1, gain: -1 };
    expect(dragValue(hold, 500)).toBe(1_500);
  });

  test("past either end it gives a little, never more than half a step", () => {
    expect(heldValue(8_000, loan)).toBe(8_000);
    const past = heldValue(12_000, loan);
    expect(past).toBeGreaterThan(8_000);
    expect(past).toBeLessThan(8_500);
    expect(heldValue(-9_000, loan)).toBeGreaterThan(-500);
    expect(give(100, 0, 50, 10)).toBeGreaterThan(give(60, 0, 50, 10));
    expect(give(30, 0, 50, 10)).toBe(30);
  });

  test("a hand with no scale under it leaves the control where it was", () => {
    expect(dragValue({ from: 3, perUnit: 0, gain: 1 }, 40)).toBe(3);
  });
});

// The figures are royal.css's (docs/design-spec.md §4.5, §7.11): --stagger
// is 55 ms and --t-base, a block's landing and the one fade, 220 ms.
describe("being built", () => {
  test("blocks land floor first, one stagger apart", () => {
    expect(landing(3).blocks).toEqual([0, 55, 110]);
  });

  test('the totals, the "=", the Ledger and the controls follow in one fade, once the last block has landed', () => {
    // The third block starts at 110 ms and lands 220 ms later.
    expect(landing(3).fade).toBe(330);
    expect(landing(3).done).toBe(550);
  });

  test("a picture one block tall is still within 440 ms", () => {
    expect(landing(1)).toEqual({ blocks: [0], fade: 220, done: 440 });
  });
});
