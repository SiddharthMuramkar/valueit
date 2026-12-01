import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import AboutPage from "@/app/(site)/about/page";
import { about } from "@/site/content/about";
import { topics } from "@/site/content/course";
import { shared } from "@/site/content/shared";
import { status } from "@/site/content/status";
import { lessonPlansWritten } from "@/site/sections/about/lesson-plans-written";
import { writtenLessons } from "@/site/sections/course/written-lessons";

const html = renderToStaticMarkup(<AboutPage />);
const text = html
  .replace(/<[^>]+>/g, "|")
  .replace(/\|+/g, "|")
  .replaceAll("&#x27;", "'");

test("the opening paragraph follows the one h1", () => {
  expect(html.match(/<h1 /g)).toHaveLength(1);
  expect(text).toContain(`|${about.h1}|${about.opening}|`);
});

test("it names nobody but Damodaran's class", () => {
  const words = [about.h1, about.opening, ...about.body].join(" ");
  expect(words).not.toMatch(/Siddharth|Muramkar/);
});

test("the body leaves the independence sentence to the footer", () => {
  expect(text).not.toContain(shared.independence);
});

test("the colophon takes its figures from the content modules", () => {
  // Counted from the Plans on disk, Topic by Topic, so the test does not
  // need changing each time a Lesson Plan is written.
  const written = topics.reduce(
    (sum, topic) => sum + writtenLessons(topic.key).length,
    0,
  );
  expect(writtenLessons("accounting-101")).toContain(1);
  expect(lessonPlansWritten()).toBe(written);
  expect(text).toContain(`|${about.colophon.plansWritten}|${written}|`);
  expect(text).toContain(
    `|${about.colophon.lessonsOpen}|${status.lessonsOpen.length}|`,
  );
  expect(text).toContain(`|${about.colophon.students}|${about.studentsSoFar}|`);
  expect(html).toContain(`<time dateTime="${status.asOf}">30 November 2026`);
});
