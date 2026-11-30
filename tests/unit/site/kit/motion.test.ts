// The pure parts of the kit's motion: the springs, the drag's arithmetic,
// the order things land in, and how long the Chatbot's hand stays.

import { describe, expect, test } from "vitest";
import { landing, landMs, staggerMs } from "@/site/kit/motion/arrival";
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

describe("springs", () => {
  test("the Student's spring is firm: it settles within 400 ms, a hair past", () => {
    const { ms, peak } = run(springs.student);
    // Within 1% of the move by 400 ms; the loop stops a little later.
    expect(settleTime(springs.student)).toBeLessThanOrEqual(0.4);
    expect(ms).toBeLessThanOrEqual(520);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.1);
  });

  test("the Chatbot's spring is softer and slower, and lands with less overshoot", () => {
    const student = run(springs.student);
    const chatbot = run(springs.chatbot);
    expect(chatbot.ms).toBeGreaterThan(student.ms);
    expect(chatbot.peak - 1).toBeLessThan(student.peak - 1);
    expect(settleTime(springs.chatbot)).toBeGreaterThan(0.3);
    expect(settleTime(springs.chatbot)).toBeLessThan(0.7);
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

describe("being built", () => {
  test("blocks land floor first, one stagger apart", () => {
    const plan = landing(3, 5);
    expect(plan.blocks).toEqual([0, staggerMs, 2 * staggerMs]);
  });

  test("the totals and equals follow the blocks, the ledger fills top first, the controls rise", () => {
    const plan = landing(3, 5);
    const lastBlock = plan.blocks.at(-1) ?? 0;
    expect(plan.heads).toBeGreaterThan(lastBlock);
    expect(plan.equals).toBeGreaterThan(plan.heads);
    expect(plan.rows).toEqual([...plan.rows].sort((a, b) => a - b));
    expect(plan.rows[0]).toBeGreaterThan(lastBlock);
    expect(plan.controls).toBeGreaterThan(lastBlock);
  });

  test("the hero's sheet is done by 700 ms", () => {
    const plan = landing(3, 5);
    expect(plan.done).toBeLessThanOrEqual(700);
    expect(plan.done).toBeGreaterThanOrEqual(2 * staggerMs + landMs);
  });
});
