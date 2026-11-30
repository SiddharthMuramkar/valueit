import { describe, expect, test } from "vitest";
import {
  type LessonAt,
  type LessonProgress,
  lessonStates,
  type TopicInOrder,
} from "@/course/progress";

/** Lesson numbers from 1 up to `last`. */
const upTo = (last: number) =>
  Array.from({ length: last }, (_item, index) => index + 1);

const titled = (count: number) =>
  upTo(count).map((lesson) => `Made-up Lesson ${lesson}`);

/** Two made-up Topics: a first of twelve Lessons, as Accounting 101 has, then a second. */
const first: TopicInOrder = { key: "first", lessons: titled(12) };
const second: TopicInOrder = { key: "second", lessons: titled(3) };
const course = [first, second];

const lessons = (topic: string, numbers: number[]): LessonAt[] =>
  numbers.map((lesson) => ({ topic, lesson }));

/** Every Lesson of both Topics has a published Plan. */
const everyPlan = [
  ...lessons("first", upTo(12)),
  ...lessons("second", upTo(3)),
];

function progress({
  topics = course,
  published = everyPlan,
  finished = [],
  owner = false,
}: {
  topics?: TopicInOrder[];
  published?: LessonAt[];
  finished?: LessonAt[];
  owner?: boolean;
}) {
  const states = lessonStates({ topics, published, finished, owner });
  const of = (topic: string): LessonProgress[] => states.get(topic) ?? [];
  return {
    of,
    statesOf: (topic: string) => of(topic).map(({ state }) => state),
    openIn: (topic: string) =>
      of(topic).flatMap(({ open }, index) => (open ? [index + 1] : [])),
  };
}

const closed = (count: number) => Array(count).fill("Closed");

describe("the order a Student takes the Course in", () => {
  test("with nothing finished, only the Course's first Lesson is open", () => {
    const { statesOf, openIn } = progress({});
    expect(statesOf("first")).toEqual(["Next", ...closed(11)]);
    expect(statesOf("second")).toEqual(closed(3));
    expect(openIn("first")).toEqual([1]);
    expect(openIn("second")).toEqual([]);
  });

  test("Lesson n opens once Lesson n − 1 of its Topic is finished", () => {
    const { statesOf, openIn } = progress({
      finished: lessons("first", [1, 2, 3]),
    });
    expect(statesOf("first")).toEqual([
      "Finished",
      "Finished",
      "Finished",
      "Next",
      ...closed(8),
    ]);
    expect(openIn("first")).toEqual([1, 2, 3, 4]);
  });

  test("the second Topic's Lesson 1 opens only once the first Topic's last Lesson is finished", () => {
    const elevenDone = progress({ finished: lessons("first", upTo(11)) });
    expect(elevenDone.statesOf("first").at(-1)).toBe("Next");
    expect(elevenDone.statesOf("second")).toEqual(closed(3));
    expect(elevenDone.openIn("second")).toEqual([]);

    const allDone = progress({ finished: lessons("first", upTo(12)) });
    expect(allDone.statesOf("second")).toEqual(["Next", "Closed", "Closed"]);
    expect(allDone.openIn("second")).toEqual([1]);
  });

  test("a Lesson without a published Plan stays closed, even once the one before it is finished", () => {
    const { of, statesOf } = progress({
      published: everyPlan.filter(
        ({ topic, lesson }) => !(topic === "first" && lesson === 2),
      ),
      finished: lessons("first", [1]),
    });
    expect(of("first")[1]).toEqual({
      state: "Closed",
      ready: false,
      open: false,
    });
    // Nor can the Lessons after it be reached.
    expect(statesOf("first").slice(2)).toEqual(closed(10));
  });

  test("a Topic behind one whose last Lesson has no Plan cannot be reached", () => {
    const { of, statesOf } = progress({
      published: everyPlan.filter(
        ({ topic, lesson }) => !(topic === "first" && lesson === 12),
      ),
      finished: lessons("first", upTo(11)),
    });
    expect(of("first")[11]).toMatchObject({ state: "Closed", ready: false });
    expect(statesOf("second")).toEqual(closed(3));
  });

  test("a Topic with no Lessons yet has no last Lesson, so the Topic after it cannot be reached", () => {
    const { statesOf } = progress({
      topics: [first, { key: "provisional", lessons: [] }, second],
      finished: lessons("first", upTo(12)),
    });
    expect(statesOf("provisional")).toEqual([]);
    expect(statesOf("second")).toEqual(closed(3));
  });

  test("a Lesson with no published Plan is Closed even when it is the Course's first", () => {
    expect(progress({ published: [] }).of("first")[0]).toEqual({
      state: "Closed",
      ready: false,
      open: false,
    });
  });

  test("a Student may open exactly the Lessons that are not Closed", () => {
    const { of } = progress({ finished: lessons("first", upTo(12)) });
    for (const lesson of [...of("first"), ...of("second")]) {
      expect(lesson.open).toBe(lesson.state !== "Closed");
    }
  });
});

describe("the owner", () => {
  test("may open any Lesson whose Plan is published, whatever the order", () => {
    const { statesOf, openIn } = progress({ owner: true });
    expect(openIn("first")).toEqual(upTo(12));
    expect(openIn("second")).toEqual([1, 2, 3]);
    // To a Student these Lessons are still closed, and the page says so.
    expect(statesOf("second")).toEqual(closed(3));
  });

  test("still cannot open a Lesson that has no published Plan", () => {
    const { openIn } = progress({
      owner: true,
      published: lessons("second", [1]),
    });
    expect(openIn("first")).toEqual([]);
    expect(openIn("second")).toEqual([1]);
  });
});
