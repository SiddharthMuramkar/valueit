// Guard: src/site/content/course.ts says what the repo decided (issue #13,
// GLOSSARY.md), and the copy that states the counts agrees with it. The
// Lesson titles against the Lesson Plans are guarded once, in
// tests/unit/course.test.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  courseSize,
  isLessonOpen,
  isLessonOpenIn,
  lessonMinutes,
  topics,
} from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { home } from "@/site/content/home";
import { route } from "@/site/content/routes";
import { status } from "@/site/content/status";

const repoRoot = join(import.meta.dirname, "../../../..");

test("five Topics, in the glossary's order", () => {
  const glossary = readFileSync(join(repoRoot, "GLOSSARY.md"), "utf8");
  const named = /each made of Lessons: (.+)\.\n/.exec(glossary)?.[1];
  expect(named).toBeDefined();
  expect(topics.map((topic) => topic.name).join(", ")).toBe(named);
});

test("the first three Topics are fixed; the last two are provisional", () => {
  expect(
    topics.map((topic) => [topic.name, topic.lessonCount, topic.provisional]),
  ).toEqual([
    ["Accounting 101", 12, false],
    ["Statistics for Finance", 19, false],
    ["Fundamentals of Finance", 16, false],
    ["Corporate Finance and Valuation", 49, true],
    ["Portfolio Management", 42, true],
  ]);
});

test("the Course adds up to about 138 Lessons, near 55 hours", () => {
  const sum = topics.reduce((total, topic) => total + topic.lessonCount, 0);
  expect(sum).toBe(138);
  expect(courseSize.lessonCount).toBe(sum);
  // 138 Lessons of about 25 minutes is about 57.5 hours; issue #13 says "near
  // 55 hours". Keep the stated figure within a tenth of the sum.
  const hours = (sum * lessonMinutes) / 60;
  expect(Math.abs(hours - courseSize.hours) / hours).toBeLessThan(0.1);
});

test("the copy that states the counts says what course.ts says", () => {
  const fixed = topics.filter((topic) => !topic.provisional);
  const provisional = topics.filter((topic) => topic.provisional);
  const inWords = ["none", "one", "two", "three", "four", "five"];
  expect(home.hero.facts).toContain(
    `Five Topics planned, about ${courseSize.lessonCount} Lessons`,
  );
  expect(coursePage.total).toBe(
    `About ${courseSize.lessonCount} Lessons planned`,
  );
  for (const topic of fixed) {
    expect(home.course.sentence).toMatch(
      new RegExp(`${topic.name}(?: has)? ${topic.lessonCount}\\b`),
    );
  }
  expect(home.course.sentence).toContain(
    `The last ${inWords[provisional.length]} Topics are provisional`,
  );
  expect(route("course").description).toContain(
    `The first ${inWords[fixed.length]} have their Lesson titles set; the last ${inWords[provisional.length]} are provisional.`,
  );
});

test("a Lesson is open only when its own Topic names it: Lesson 1 of one Topic opens no other Topic's Lesson 1", () => {
  const open = [{ topic: "accounting-101", lesson: 1 }] as const;
  expect(isLessonOpenIn(open, "accounting-101", 1)).toBe(true);
  expect(isLessonOpenIn(open, "accounting-101", 2)).toBe(false);
  expect(isLessonOpenIn(open, "statistics-for-finance", 1)).toBe(false);
  expect(isLessonOpenIn(open, "fundamentals-of-finance", 1)).toBe(false);
  expect(isLessonOpenIn([], "accounting-101", 1)).toBe(false);
});

test("the Course page opens exactly the Lessons status.ts names, and no other", () => {
  const opened = topics
    .flatMap((topic) =>
      topic.lessons.map((_, index) => ({
        topic: topic.key,
        lesson: index + 1,
      })),
    )
    .filter(({ topic, lesson }) => isLessonOpen(topic, lesson));
  // status.ts lists them in the Course's order (status.test.ts).
  expect(opened).toEqual(status.lessonsOpen);
});

test("every Topic key is a folder name for its Lesson Plans", () => {
  for (const topic of topics) {
    expect(topic.key).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
});
