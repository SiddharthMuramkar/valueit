import { expect, test } from "vitest";
import { standingRules } from "@/lesson-turn/standing-rules";

test("the Chatbot's standing rules stay one page", () => {
  const words = standingRules().split(/\s+/).filter(Boolean);

  expect(words.length).toBeGreaterThan(0);
  expect(words.length).toBeLessThanOrEqual(500);
});
