import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { lessonNumber, topicCalled, topics } from "@/course/course";
import { routes } from "@/site/content/routes";

const appFolder = join(import.meta.dirname, "../../src/app");
const plansFolder = join(import.meta.dirname, "../../docs/lesson-plans");

describe("the Course's list of Topics", () => {
  test("a Topic with Lesson titles has one for each of its Lessons, each once; a provisional Topic has none yet", () => {
    for (const topic of topics) {
      if (topic.provisional) {
        expect(topic.lessons, topic.name).toEqual([]);
      } else {
        expect(topic.lessons, topic.name).toHaveLength(topic.lessonCount);
        expect(new Set(topic.lessons).size, topic.name).toBe(
          topic.lessons.length,
        );
      }
    }
  });

  test("a Topic's Lesson titles match its written Lesson Plans, each Plan's own and the next one it names", () => {
    let read = 0;
    for (const topic of topics.filter(({ lessons }) => lessons.length)) {
      const folder = join(plansFolder, topic.key);
      if (!existsSync(folder)) continue;
      const plans = readdirSync(folder).filter((name) => name.endsWith(".md"));
      for (const name of plans) {
        const where = `docs/lesson-plans/${topic.key}/${name}`;
        const plan = readFileSync(join(folder, name), "utf8");
        const heading = /^# (.+), Lesson (\d+): (.+)$/m.exec(plan);
        expect(
          heading,
          `${where} has no "# <Topic>, Lesson N:" heading`,
        ).not.toBeNull();
        const [, named, number, title] = heading ?? [];
        expect(named, where).toBe(topic.name);
        expect(
          topic.lessons[Number(number) - 1],
          `${where} is titled "${title}"; src/course/course.ts must say the same`,
        ).toBe(title);
        const next = /^\| Next \| Lesson (\d+): (.+?) \|$/m.exec(plan);
        if (next) {
          expect(topic.lessons[Number(next[1]) - 1], where).toBe(next[2]);
        }
        read++;
      }
    }
    expect(read).toBeGreaterThan(0);
  });

  test("every Topic is found by its key, and nothing else is", () => {
    for (const topic of topics) expect(topicCalled(topic.key)).toBe(topic);
    for (const other of ["", "Accounting 101", "/accounting-101", "admin"]) {
      expect(topicCalled(other), other).toBeUndefined();
    }
  });

  test("no page of the app takes a Topic's address, which would hide its Lessons", () => {
    const folders = (folder: string) =>
      readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    const taken = new Set([
      ...folders(appFolder),
      ...folders(join(appFolder, "(site)")),
      ...routes.map((route) => route.path.slice(1)),
    ]);
    for (const topic of topics)
      expect(taken.has(topic.key), topic.key).toBe(false);
  });
});

describe("the Lesson an address names", () => {
  const accounting = topicCalled("accounting-101");
  if (!accounting) throw new Error("Accounting 101 is missing");

  test("is a Lesson of its Topic, written as a plain number", () => {
    expect(lessonNumber(accounting, "1")).toBe(1);
    expect(lessonNumber(accounting, "12")).toBe(12);
    for (const other of ["0", "13", "01", "1.0", "1e1", " 1", "", "one"]) {
      expect(lessonNumber(accounting, other), other).toBeUndefined();
    }
  });

  test("is none in a Topic without Lesson titles", () => {
    const provisional = topics.find(({ lessons }) => lessons.length === 0);
    if (!provisional) throw new Error("No Topic is provisional");
    expect(lessonNumber(provisional, "1")).toBeUndefined();
  });
});
