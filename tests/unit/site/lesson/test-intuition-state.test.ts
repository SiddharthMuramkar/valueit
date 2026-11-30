import { describe, expect, test } from "vitest";
import {
  canPick,
  reduceTestIntuition,
  rightKeyOf,
  startTestIntuition,
  type TestIntuitionAnswers,
  verdictOf,
} from "@/site/lesson/parts/test-intuition-state";

// Made up for these tests: Maya's coffee cart, not one of the Plan's questions.
const answers: TestIntuitionAnswers = [
  {
    key: "a",
    text: "The cart is worth more.",
    right: false,
    why: "Nothing the cart owns changed.",
  },
  {
    key: "b",
    text: "Cash goes up by 500.",
    right: true,
    why: "Maya puts 500 in, so cash and what is left for her both grow.",
  },
  {
    key: "c",
    text: "The bank is owed 500 more.",
    right: false,
    why: "She did not borrow it.",
  },
  {
    key: "d",
    text: "Nothing changes.",
    right: false,
    why: "Both sides grow by 500.",
  },
];

describe("a Test intuition's picks", () => {
  test("starts with nothing picked, nothing marked, every answer open", () => {
    const state = startTestIntuition(answers);
    for (const { key } of answers) {
      expect(verdictOf(state, key)).toBeNull();
      expect(canPick(state, key)).toBe(true);
    }
    expect(state.done).toBe(false);
    expect(state.hintOpen).toBe(false);
  });

  test("a wrong pick is marked and leaves the rest pickable", () => {
    const state = reduceTestIntuition(startTestIntuition(answers), {
      type: "pick",
      key: "a",
    });
    expect(verdictOf(state, "a")).toBe("wrong");
    expect(canPick(state, "a")).toBe(false);
    for (const key of ["b", "c", "d"]) {
      expect(verdictOf(state, key)).toBeNull();
      expect(canPick(state, key)).toBe(true);
    }
    expect(state.done).toBe(false);
  });

  test("picking the same wrong answer again changes nothing", () => {
    const once = startTestIntuition(answers, ["c"]);
    expect(reduceTestIntuition(once, { type: "pick", key: "c" })).toBe(once);
  });

  test("the right pick ends it, and nothing can be picked after", () => {
    const state = startTestIntuition(answers, ["a", "d", "b"]);
    expect(verdictOf(state, "b")).toBe("right");
    expect(verdictOf(state, "a")).toBe("wrong");
    expect(verdictOf(state, "d")).toBe("wrong");
    expect(verdictOf(state, "c")).toBeNull();
    expect(state.done).toBe(true);
    for (const { key } of answers) expect(canPick(state, key)).toBe(false);
    expect(reduceTestIntuition(state, { type: "pick", key: "c" })).toBe(state);
  });

  test("a key that is not an answer changes nothing", () => {
    const state = startTestIntuition(answers);
    expect(reduceTestIntuition(state, { type: "pick", key: "e" })).toBe(state);
  });

  test("nothing counts tries: no number is kept, however many picks", () => {
    const state = startTestIntuition(answers, ["a", "c", "d", "b"]);
    const numbers = Object.values(state).filter(
      (value) => typeof value === "number",
    );
    expect(numbers).toEqual([]);
  });

  test("I'm stuck opens the hint before the answer is found, not after", () => {
    const open = reduceTestIntuition(startTestIntuition(answers), {
      type: "toggleHint",
    });
    expect(open.hintOpen).toBe(true);
    const done = startTestIntuition(answers, ["b"]);
    expect(reduceTestIntuition(done, { type: "toggleHint" })).toBe(done);
  });

  test("four answers with one right are required", () => {
    expect(rightKeyOf(answers)).toBe("b");
    const twoRight = answers.map((answer) => ({ ...answer, right: true }));
    expect(() => rightKeyOf(twoRight)).toThrow();
    expect(() => rightKeyOf(answers.slice(0, 3))).toThrow();
  });
});
