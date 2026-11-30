// Guard: src/site/content/course.ts says what the repo decided (issue #13,
// GLOSSARY.md) and stays in step with the Lesson Plans as they are written.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  accounting101Lessons,
  courseSize,
  isLessonOpen,
  lessonMinutes,
  topics,
} from "@/site/content/course";
import { status } from "@/site/content/status";

const repoRoot = join(import.meta.dirname, "../../../..");

test("five Topics, in the glossary's order", () => {
  const glossary = readFileSync(join(repoRoot, "GLOSSARY.md"), "utf8");
  const named = /each made of Lessons: (.+)\.\n/.exec(glossary)?.[1];
  expect(named).toBeDefined();
  expect(topics.map((topic) => topic.name).join(", ")).toBe(named);
});

test("only Accounting 101 is fixed; the other four are provisional", () => {
  expect(
    topics.map((topic) => [topic.name, topic.lessonCount, topic.provisional]),
  ).toEqual([
    ["Accounting 101", 12, false],
    ["Statistics for Finance", 18, true],
    ["Fundamentals of Finance", 16, true],
    ["Corporate Finance and Valuation", 49, true],
    ["Portfolio Management", 42, true],
  ]);
});

test("the Course adds up to about 137 Lessons, near 55 hours", () => {
  const sum = topics.reduce((total, topic) => total + topic.lessonCount, 0);
  expect(sum).toBe(137);
  expect(courseSize.lessonCount).toBe(sum);
  // 137 Lessons of about 25 minutes is about 57 hours; issue #13 says "near
  // 55 hours". Keep the stated figure within a tenth of the sum.
  const hours = (sum * lessonMinutes) / 60;
  expect(Math.abs(hours - courseSize.hours) / hours).toBeLessThan(0.1);
});

test("Accounting 101 lists its twelve Lessons once each, in order", () => {
  const accounting = topics.find((topic) => topic.key === "accounting-101");
  expect(accounting?.lessonCount).toBe(accounting101Lessons.length);
  expect(accounting101Lessons.map((lesson) => lesson.number)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
  ]);
  const titles = accounting101Lessons.map((lesson) => lesson.title);
  expect(new Set(titles).size).toBe(titles.length);
});

test("each written Lesson Plan has the title the Course page shows", () => {
  const folder = join(repoRoot, "docs/lesson-plans/accounting-101");
  const plans = readdirSync(folder).filter((name) => name.endsWith(".md"));
  expect(plans.length).toBeGreaterThan(0);
  for (const name of plans) {
    const plan = readFileSync(join(folder, name), "utf8");
    const heading = /^# Accounting 101, Lesson (\d+): (.+)$/m.exec(plan);
    expect(
      heading,
      `${name} has no "# Accounting 101, Lesson N:" heading`,
    ).not.toBeNull();
    const [, number, title] = heading ?? [];
    expect(
      accounting101Lessons[Number(number) - 1]?.title,
      `docs/lesson-plans/accounting-101/${name} is titled "${title}"; src/site/content/course.ts must say the same`,
    ).toBe(title);
    const next = /^\| Next \| Lesson (\d+): (.+?) \|$/m.exec(plan);
    if (next) {
      expect(accounting101Lessons[Number(next[1]) - 1]?.title).toBe(next[2]);
    }
  }
});

test("a Lesson is open only when status.ts says so", () => {
  for (const lesson of accounting101Lessons) {
    expect(isLessonOpen(lesson.number)).toBe(
      status.lessonsOpen.includes(lesson.number),
    );
  }
});

test("every Topic key is a folder name for its Lesson Plans", () => {
  for (const topic of topics) {
    expect(topic.key).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
});
