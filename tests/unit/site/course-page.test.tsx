// The Course page as a ledger (docs/design-spec.md §9.4), from its static
// markup: the opening, Accounting 101's twelve ruled Lessons beside its name,
// the provisional Topics, the total, the foot, and an id on each Topic for
// the Course scale to link to. How it looks is measured in the browser, in
// tests/e2e/site/course-page.spec.ts.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import CoursePage from "@/app/(site)/course/page";
import { accounting101Lessons, courseSize } from "@/site/content/course";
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

/** The element that opens at `start`, whole: its tag, all inside it, its end tag. */
function elementFrom(html: string, start: number): string {
  const name = /^<([a-z][a-z0-9]*)/.exec(html.slice(start))?.[1];
  if (start < 0 || !name) throw new Error(`no element at ${start}`);
  const tags = new RegExp(`<(/?)${name}(?=[\\s>])[^>]*>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[1] ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  throw new Error(`<${name}> at ${start} never closes`);
}

/** The first element, whole, whose opening tag matches. */
function first(html: string, openingTag: RegExp): string {
  return elementFrom(html, html.search(openingTag));
}

/** The elements directly inside an element, whole, in order. */
function children(element: string): string[] {
  const inside: string[] = [];
  const end = element.lastIndexOf("</");
  let at = element.indexOf(">") + 1;
  for (let next = element.indexOf("<", at); next !== -1 && next < end; ) {
    const child = elementFrom(element, next);
    inside.push(child);
    at = next + child.length;
    next = element.indexOf("<", at);
  }
  return inside;
}

/** A class's own name, as Vitest prints it: "dashed" for _dashed_x1y2. */
function looksOf(classes: string): string[] {
  return classes
    .split(" ")
    .map((name) => /^_([a-zA-Z]+)_/.exec(name)?.[1])
    .filter((name) => name !== undefined)
    .sort();
}

/** Every tag drawn in some markup: its words, and solid or dashed. */
function tagsIn(html: string): { words: string; look: string }[] {
  return [...html.matchAll(/<span class="([^"]*)"[^>]*>([^<]*)<\/span>/g)]
    .filter(([, classes]) => looksOf(classes).includes("tag"))
    .map(([, classes, words]) => ({
      words: text(words).trim(),
      look: looksOf(classes).includes("dashed") ? "dashed" : "solid",
    }));
}

const markup = renderToStaticMarkup(<CoursePage />);
const seen = text(markup);

/** The page's own sections, in order: the opening, the Topics, the foot. */
const bands = children(`<div>${markup}</div>`);

/** A Topic's section, named by its heading's id. */
function topicSection(id: string): string {
  return first(markup, new RegExp(`<section [^>]*aria-labelledby="${id}"`));
}

/** Accounting 101's Lessons: the rows of its list, in order. */
const lessonRows = children(first(topicSection("accounting-101"), /<ol /));

const topicsById = [
  ["accounting-101", "Accounting 101"],
  ["statistics-for-finance", "Statistics for Finance"],
  ["fundamentals-of-finance", "Fundamentals of Finance"],
  ["corporate-finance-and-valuation", "Corporate Finance and Valuation"],
  ["portfolio-management", "Portfolio Management"],
] as const;

describe("the Course page", () => {
  test("has one h1 and an h2 for each of the five Topics, in order", () => {
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
    const at = topicsById.map(([, name]) => markup.indexOf(`>${name}</h2>`));
    expect(at.every((index) => index > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  test("gives each Topic an id the Course scale can link to, on its name", () => {
    for (const [id, name] of topicsById) {
      expect(markup).toMatch(
        new RegExp(`<h2 [^>]*\\bid="${id}"[^>]*>${name}</h2>`),
      );
      expect(markup.split(`id="${id}"`)).toHaveLength(2);
    }
  });
});

describe("the opening", () => {
  test("holds the h1, the lead and the dated status line, in that order, then the Course scale", () => {
    const [opening] = bands;
    const places = [
      opening.search(/<h1 [^>]*>The Course<\/h1>/),
      opening.indexOf(
        "Five Topics, each a run of Lessons, all in a fixed order.",
      ),
      opening.indexOf(`<time dateTime="${status.asOf}"`),
      opening.indexOf('data-widget="course-scale"'),
    ];
    expect(places.every((place) => place > 0)).toBe(true);
    expect([...places].sort((a, b) => a - b)).toEqual(places);
    const line = first(opening, /<p [^>]*><time /);
    expect(text(line).trim()).toMatch(
      /^\d{1,2} [A-Z][a-z]+ \d{4} \. Opening, by invitation\. Lesson 1's Lesson Plan is written\. No Lesson is open yet\.$/,
    );
  });
});

describe("Accounting 101", () => {
  test("keeps its name and both sentences in one column that stays in view beside its Lessons", () => {
    const topic = topicSection("accounting-101");
    expect(topic.match(/data-sticky=/g)).toHaveLength(1);
    const column = first(topic, /<div [^>]*data-sticky=""/);
    expect(column).toMatch(/>Accounting 101<\/h2>/);
    expect(text(column)).toContain(
      "Reading a company's accounts: what it owns, owes and earns, and where its cash went.",
    );
    expect(text(column)).toContain(
      "The teaching example is Maya's coffee cart, a made-up company.",
    );
    expect(column).not.toContain("<ol");
    expect(topic).toContain('<ol aria-labelledby="accounting-101"');
  });

  test("rules twelve Lessons on the split line, each with its number, its title verbatim and its state as a tag", () => {
    expect(lessonRows).toHaveLength(12);
    lessonRows.forEach((row, index) => {
      const number = index + 1;
      expect(row).toMatch(/^<li[\s>]/);
      expect(row).toMatch(
        new RegExp(`<span class="_number_[^"]*">${number}</span>`),
      );
      expect(text(row)).toContain(accounting101Lessons[index].title);
      // Not open yet is dashed: not real yet. A written Lesson Plan is
      // solid: true now. While status.lessonsOpen is empty no Lesson is
      // open, and only Lesson 1's Plan is written.
      expect(tagsIn(row)).toEqual(
        number === 1
          ? [
              { words: "Not open yet", look: "dashed" },
              { words: "Lesson Plan written", look: "solid" },
            ]
          : [{ words: "Not open yet", look: "dashed" }],
      );
    });
    expect(status.lessonsOpen).toEqual([]);
    expect(seen).not.toMatch(/\bOpen\b(?! yet)/);
  });

  test("opens Lesson 1, and only Lesson 1, to its 25-minute bar, lying down under its title", () => {
    const [lesson1, ...rest] = lessonRows;
    const bar = lesson1.indexOf('data-widget="lesson-minutes"');
    expect(bar).toBeGreaterThan(
      lesson1.indexOf("What a company owns, owes and earns"),
    );
    expect(lesson1).toContain('data-lay="flat"');
    expect(text(lesson1)).toContain(
      "Lesson 1, from its Lesson Plan: five ideas in about 25 minutes.",
    );
    for (const row of rest) expect(row).not.toContain("data-widget");
  });
});

describe("the provisional Topics", () => {
  test("each give the name, then on the split line 'Lesson titles not set yet' and the count, with 'provisional' as a dashed tag", () => {
    const counts = [
      ["statistics-for-finance", "Statistics for Finance", 18],
      ["fundamentals-of-finance", "Fundamentals of Finance", 16],
      [
        "corporate-finance-and-valuation",
        "Corporate Finance and Valuation",
        49,
      ],
      ["portfolio-management", "Portfolio Management", 42],
    ] as const;
    for (const [id, name, count] of counts) {
      const topic = topicSection(id);
      const [nameColumn, splitLine] = children(first(topic, /<div /));
      expect(nameColumn).toMatch(new RegExp(`>${name}</h2>`));
      const said = text(splitLine);
      expect(said).toContain("Lesson titles not set yet");
      expect(said).toMatch(new RegExp(`\\babout ${count} Lessons\\b`));
      expect(said).not.toContain("·");
      expect(tagsIn(splitLine)).toEqual([
        { words: "provisional", look: "dashed" },
      ]);
      expect(topic).not.toMatch(/<(?:ol|ul|li)[\s>]/);
    }
  });
});

describe("the total", () => {
  test("is the Course's own sum, said once after the last Topic, with no hours", () => {
    expect(coursePage.total).toBe(
      `About ${courseSize.lessonCount} Lessons planned`,
    );
    expect(seen.split(coursePage.total)).toHaveLength(2);
    expect(markup.indexOf(`>${coursePage.total}</p>`)).toBeGreaterThan(
      markup.indexOf(
        "Lesson titles not set yet",
        markup.indexOf('id="portfolio-management"'),
      ),
    );
    expect(seen).not.toMatch(/\bhours?\b/i);
    expect(seen).not.toMatch(/%/);
  });
});

describe("the foot", () => {
  test("has two paragraphs, then 'Go through a sample Lesson' as the primary button", () => {
    const foot = bands[bands.length - 1];
    const paragraphs = [...foot.matchAll(/<p[\s>]/g)].map((paragraph) =>
      elementFrom(foot, paragraph.index),
    );
    expect(paragraphs.map((paragraph) => text(paragraph).trim())).toEqual([
      "The Course follows the order of Aswath Damodaran's Classes and teaches in its own words.",
      "Lessons need a laptop, or an iPad held sideways.",
    ]);
    const at = foot.search(/<a [^>]*href="\/sample-lesson"/);
    expect(foot.lastIndexOf("<p")).toBeLessThan(at);
    const button = elementFrom(foot, at);
    expect(text(button).trim()).toBe("Go through a sample Lesson");
    expect(looksOf(/class="([^"]*)"/.exec(button)?.[1] ?? "")).toEqual([
      "button",
      "primary",
      "regular",
    ]);
    // The footer under it carries the independence sentence on every page.
    expect(text(foot)).not.toContain("ValueIt is independent.");
  });
});
