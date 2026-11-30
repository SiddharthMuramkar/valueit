import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import AboutPage from "@/app/(site)/about/page";
import { about } from "@/site/content/about";
import { shared } from "@/site/content/shared";
import { accessButton, status } from "@/site/content/status";
import { lessonPlansWritten } from "@/site/sections/about/lesson-plans-written";

const html = renderToStaticMarkup(<AboutPage />);
const text = html
  .replace(/<[^>]+>/g, "|")
  .replace(/\|+/g, "|")
  .replaceAll("&#x27;", "'");

/** A tag's own classes, by name: "headline" for _headline_x1y2. */
function looksOf(tag: string): string[] {
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? "")
    .split(" ")
    .map((name) => /^_([a-zA-Z]+)_/.exec(name)?.[1])
    .filter((name) => name !== undefined)
    .sort();
}

test("the one h1 takes the headline size, and the opening follows it", () => {
  expect(html.match(/<h1 /g)).toHaveLength(1);
  expect(looksOf(/<h1 [^>]*>/.exec(html)?.[0] ?? "")).toContain("headline");
  expect(text).toContain(`|${about.h1}|${about.opening}|`);
});

test("it names nobody but Damodaran's class", () => {
  const words = [about.h1, about.opening, ...about.body].join(" ");
  expect(words).not.toMatch(/Siddharth|Muramkar/);
});

test("after the body, the independence paragraph, quiet, then the sample Lesson as the primary button and asking for access as the secondary", () => {
  const independence = html.indexOf(shared.independence);
  expect(independence).toBeGreaterThan(html.indexOf(about.body[3]));
  const paragraph = html.slice(html.lastIndexOf("<p ", independence));
  expect(looksOf(paragraph)).toEqual(["independence"]);

  const links = [...html.matchAll(/<a [^>]*>(?:<[^>]+>)*([^<]*)/g)].map(
    (link) => ({ at: link.index, tag: link[0], words: link[1] }),
  );
  expect(links.map((link) => link.words)).toEqual([
    about.sampleLink,
    accessButton.label,
  ]);
  expect(links[0].at).toBeGreaterThan(independence);
  expect(links[0].tag).toContain('href="/sample-lesson"');
  expect(looksOf(links[0].tag)).toContain("primary");
  expect(links[1].tag).toContain(`href="${accessButton.href}"`);
  expect(looksOf(links[1].tag)).toContain("outline");
});

test("the four facts are ruled rows, the one column that stays in view", () => {
  expect(html.match(/data-sticky=/g)).toHaveLength(1);
  const column = html.slice(html.indexOf("data-sticky="));
  const rows = /<dl [^>]*>/.exec(column)?.[0] ?? "";
  expect(looksOf(rows)).toContain("rows");
  expect(column.match(/<dt /g)).toHaveLength(4);
  expect(column).not.toContain(about.body[0]);
});

test("the colophon takes its figures from the content modules", () => {
  expect(lessonPlansWritten()).toBe(1);
  expect(text).toContain(`|${about.colophon.plansWritten}|1|`);
  expect(text).toContain(
    `|${about.colophon.lessonsOpen}|${status.lessonsOpen.length}|`,
  );
  expect(text).toContain(`|${about.colophon.students}|${about.studentsSoFar}|`);
  expect(html).toContain(`<time dateTime="${status.asOf}">30 November 2026`);
});
