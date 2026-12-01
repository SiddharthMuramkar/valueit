import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import CoursePage from "@/app/(site)/course/page";
import { courseMarks, courseSize, topics } from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { status } from "@/site/content/status";
import { writtenLessons } from "@/site/sections/course/written-lessons";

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

const withTitles = topics.filter((topic) => topic.lessons.length > 0);
const provisional = topics.filter((topic) => topic.provisional);

/** A Topic's part of the page: from its heading to the next Topic's, or to the total. */
function partOf(key: string): string {
  const at = topics.findIndex((topic) => topic.key === key);
  const next = topics[at + 1];
  const from = markup.indexOf(`id="topic-${key}"`);
  const to = next
    ? markup.indexOf(`id="topic-${next.key}"`)
    : markup.indexOf(coursePage.total);
  expect(from, key).toBeGreaterThan(0);
  expect(to, key).toBeGreaterThan(from);
  return markup.slice(from, to);
}

describe("the Course page", () => {
  test("has one h1 and an h2 for each of the five Topics, in order", () => {
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
    const names = topics.map((topic) => topic.name);
    const at = names.map((name) => markup.indexOf(`>${name}</h2>`));
    expect(at.every((index) => index > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  test("shows Accounting 101, Statistics for Finance and Fundamentals of Finance with their titles", () => {
    expect(withTitles.map((topic) => topic.key)).toEqual([
      "accounting-101",
      "statistics-for-finance",
      "fundamentals-of-finance",
    ]);
  });

  test.each(withTitles.map((topic) => [topic.name, topic] as const))(
    "lists every one of %s's titles verbatim, numbered, in order",
    (_, topic) => {
      const part = partOf(topic.key);
      const list = part.slice(part.indexOf("<ol"), part.indexOf("</ol>"));
      expect(list).toContain(`aria-labelledby="topic-${topic.key}"`);
      expect(list.match(/<li[\s>]/g)).toHaveLength(topic.lessonCount);
      expect(list.match(/<span class="_number_/g)).toHaveLength(
        topic.lessonCount,
      );
      let from = 0;
      for (const title of topic.lessons) {
        const index = text(list).indexOf(` ${title} `, from);
        expect(index, title).toBeGreaterThanOrEqual(from);
        from = index + title.length;
      }
    },
  );

  test("says what each Topic with titles is about, and keeps Accounting 101's own lines", () => {
    for (const topic of withTitles) {
      const about =
        coursePage.topicAbout[topic.key as keyof typeof coursePage.topicAbout];
      expect(about, topic.key).toBeTruthy();
      expect(text(partOf(topic.key))).toContain(about);
    }
    const accounting = partOf("accounting-101");
    expect(text(accounting)).toContain(coursePage.accounting101.example);
    expect(text(accounting)).toContain(coursePage.minutesCaption);
    for (const topic of withTitles.slice(1)) {
      expect(text(partOf(topic.key))).not.toContain(
        coursePage.accounting101.example,
      );
      expect(text(partOf(topic.key))).not.toContain(coursePage.minutesCaption);
    }
    expect(markup.split(coursePage.minutesCaption)).toHaveLength(2);
  });

  test("says no Lesson is open while status.lessonsOpen is empty", () => {
    expect(status.lessonsOpen).toEqual([]);
    const lessons = withTitles.reduce(
      (sum, topic) => sum + topic.lessons.length,
      0,
    );
    expect(seen.split(courseMarks.notOpenYet)).toHaveLength(lessons + 1);
    expect(seen).not.toMatch(/\bOpen\b(?! yet)/);
  });

  test("marks each Lesson whose Lesson Plan is written, Topic by Topic, as read from disk", () => {
    for (const topic of withTitles) {
      const written = writtenLessons(topic.key);
      const rows = partOf(topic.key)
        .split(/<li[\s>]/)
        .slice(1);
      expect(rows, topic.key).toHaveLength(topic.lessonCount);
      rows.forEach((row, index) => {
        expect(
          text(row).includes(coursePage.state.planWritten),
          `${topic.key} Lesson ${index + 1}`,
        ).toBe(written.includes(index + 1));
      });
    }
    expect(writtenLessons("accounting-101")).toContain(1);
  });

  test("gives each provisional Topic its about-count and no titles", () => {
    expect(provisional.map((topic) => topic.key)).toEqual([
      "corporate-finance-and-valuation",
      "portfolio-management",
    ]);
    for (const topic of provisional) {
      const part = partOf(topic.key);
      expect(text(part)).toContain(coursePage.provisional.note);
      expect(text(part)).toContain(
        `about ${topic.lessonCount} Lessons · provisional`,
      );
      expect(part).not.toMatch(/<(?:ol|ul|li)[\s>]/);
    }
    expect(seen.split(coursePage.provisional.note)).toHaveLength(
      provisional.length + 1,
    );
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
