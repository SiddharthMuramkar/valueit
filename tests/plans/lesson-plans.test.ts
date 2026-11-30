// The Plan check, run over every Lesson Plan in the repo as part of the one
// command. A Plan that fails it says what is wrong and on which line.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { readLessonPlan } from "@/lesson-plans/read-lesson-plan";

const folder = "docs/lesson-plans";
const plans = readdirSync(folder, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".md"))
  .sort();

test("there are Lesson Plans to check", () => {
  expect(plans.length).toBeGreaterThan(0);
});

test.each(plans)("%s passes the Plan check", (file) => {
  const where = path.join(folder, file);
  const reading = readLessonPlan(readFileSync(where, "utf8"));
  if (!reading.ok) {
    const problems = reading.problems.map(
      ({ line, where: part, problem }) =>
        `  ${where}:${line}  ${part}: ${problem}`,
    );
    throw new Error(`${where} fails the Plan check:\n${problems.join("\n")}`);
  }
  expect(
    Number(/^(\d+)-/.exec(path.basename(file))?.[1]),
    `${where} must be named after its Lesson number`,
  ).toBe(reading.plan.lesson);
});
