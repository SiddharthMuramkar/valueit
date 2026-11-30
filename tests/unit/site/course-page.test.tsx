import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import CoursePage from "@/app/(site)/course/page";
import {
  accounting101Lessons,
  courseMarks,
  courseSize,
  topics,
} from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { status } from "@/site/content/status";

/** The text a reader sees, from static markup. */
function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ");
}

const markup = renderToStaticMarkup(<CoursePage />);
const seen = text(markup);

describe("the Course page", () => {
  test("has one h1 and an h2 for each of the five Topics, in order", () => {
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
    const names = topics.map((topic) => topic.name);
    const at = names.map((name) => markup.indexOf(`>${name}</h2>`));
    expect(at.every((index) => index > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  test("lists Accounting 101's twelve titles verbatim, numbered, in order", () => {
    const list = markup.slice(
      markup.indexOf("<ol"),
      markup.indexOf('id="topic-statistics-for-finance"'),
    );
    expect(list.match(/<span class="_number_/g)).toHaveLength(12);
    let from = 0;
    for (const { title } of accounting101Lessons) {
      const index = text(list).indexOf(title, from);
      expect(index).toBeGreaterThanOrEqual(from);
      from = index;
    }
  });

  test("says no Lesson is open while status.lessonsOpen is empty", () => {
    expect(status.lessonsOpen).toEqual([]);
    expect(seen.split(courseMarks.notOpenYet)).toHaveLength(13);
    expect(seen).not.toMatch(/\bOpen\b(?! yet)/);
    expect(seen.split(coursePage.state.planWritten)).toHaveLength(2);
  });

  test("gives each provisional Topic an about-count and no titles", () => {
    for (const topic of topics.filter((each) => each.provisional)) {
      expect(seen).toContain(
        `about ${topic.lessonCount} Lessons · provisional`,
      );
    }
    expect(seen.split(coursePage.provisional.note)).toHaveLength(5);
  });

  test("states the total from the Course's own sum, and no hours", () => {
    expect(coursePage.total).toBe(
      `About ${courseSize.lessonCount} Lessons planned`,
    );
    expect(seen).toContain(coursePage.total);
    expect(seen).not.toMatch(/\bhours?\b/i);
    expect(seen).not.toMatch(/%/);
  });

  test("leaves the independence sentence to the footer and keeps a way on to the sample Lesson", () => {
    expect(seen).toContain(coursePage.order);
    expect(seen).not.toContain("ValueIt is independent.");
    expect(markup).toContain('href="/sample-lesson"');
  });
});
