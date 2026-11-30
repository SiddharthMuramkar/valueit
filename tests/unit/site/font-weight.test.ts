// Guard: nothing on the public site or the live Lesson is heavier than 680
// (docs/design-spec.md §4.2). Every weight token is 680 at most; every weight
// their stylesheets set comes to 680 at most, as a token from
// src/styles/royal.css or a number; and no component of theirs uses
// Tailwind's bold classes. A failure reads:  <file>:<line> "<found>".
//
// What source cannot show (a bare <strong>, a table header, anything that
// inherits its weight) is checked in the browser, in tests/e2e/site/type.spec.ts
// and tests/e2e/lesson-look.spec.ts.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  lessonSourceFiles,
  readSource,
  repoRoot,
  siteSourceFiles,
} from "./content/source-scan";

const heaviest = 680;

/** The weight tokens of royal.css, by name: "text" for --font-weight-text. */
const weightTokens: ReadonlyMap<string, number> = new Map(
  [
    ...readSource("src/styles/royal.css").matchAll(
      /--font-weight-([a-z-]+)\s*:\s*(\d+)\s*;/g,
    ),
  ].map((match) => [match[1], Number(match[2])]),
);

type Problem = { line: number; found: string };

function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split("\n").length;
}

/**
 * One word of a weight: a number, a weight token, or a keyword. `bolder` can
 * pass 680, and a value this guard cannot read could too: both count as heavy.
 */
function weightOfWord(word: string): number | "heavy" | undefined {
  if (/^\d+(?:\.\d+)?$/.test(word)) return Number(word);
  const token = word.match(/^var\(--font-weight-([a-z-]+)(?:,.*)?\)$/);
  if (token) return weightTokens.get(token[1]) ?? "heavy";
  if (word === "bold") return 700;
  if (word === "bolder") return "heavy";
  if (word === "normal") return 400;
  if (/^(?:lighter|inherit|initial|unset|revert|revert-layer)$/.test(word)) {
    return undefined;
  }
  return "heavy";
}

/** Where a stylesheet sets a weight past 680, or one this guard cannot read. */
function heavyWeights(css: string): Problem[] {
  // Comments and @font-face rules go, keeping the line numbers: a face's
  // weight is the range its file covers, not a weight anything is set in.
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  const text = css
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/@font-face\s*\{[^}]*\}/g, blank);
  const problems: Problem[] = [];
  const declarations =
    /(?<![\w-])(font-weight|font|font-variation-settings)\s*:\s*([^;{}]+)/g;
  for (const match of text.matchAll(declarations)) {
    const [, property, raw] = match;
    const value = raw
      .replace(/!important/, "")
      .replace(/\s+/g, " ")
      .trim();
    let weights: (number | "heavy" | undefined)[];
    if (property === "font-variation-settings") {
      const wght = value.match(/["']wght["']\s+([\d.]+)/);
      weights = wght ? [Number(wght[1])] : [];
    } else if (property === "font") {
      // In the shorthand, only a number, a weight token or a weight keyword is a weight.
      weights = value
        .split(" ")
        .filter((word) =>
          /^(?:\d+|var\(--font-weight-.*|bold|bolder)$/.test(word),
        )
        .map(weightOfWord);
    } else {
      weights = [weightOfWord(value)];
    }
    if (
      weights.some((weight) => weight === "heavy" || (weight ?? 0) > heaviest)
    ) {
      problems.push({
        line: lineAt(text, match.index),
        found: `${property}: ${value}`,
      });
    }
  }
  return problems;
}

/** Tailwind's classes past 680: font-bold is 700, font-extrabold 800, font-black 900. */
function boldClasses(source: string): Problem[] {
  return [
    ...source.matchAll(/(?<![\w-])font-(?:bold|extrabold|black)(?![\w-])/g),
  ].map((match) => ({ line: lineAt(source, match.index), found: match[0] }));
}

/** The public site's stylesheets: its own, the app's top-level ones, and src/styles. */
function siteStylesheets(): string[] {
  const topLevel = (folder: string) =>
    readdirSync(join(repoRoot, folder), { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".css"))
      .map((entry) => `${folder}/${entry.name}`);
  return [
    ...siteSourceFiles().filter((file) => file.endsWith(".css")),
    ...topLevel("src/app"),
    ...topLevel("src/styles"),
  ].sort();
}

function listed(file: string, problems: Problem[]): string[] {
  return problems.map(({ line, found }) => `${file}:${line} "${found}"`);
}

test("every weight token in royal.css is 680 or lighter", () => {
  expect(weightTokens.get("text")).toBeDefined();
  expect([...weightTokens].filter(([, weight]) => weight > heaviest)).toEqual(
    [],
  );
});

test("no stylesheet of the public site sets a weight past 680", () => {
  const files = siteStylesheets();
  expect(files).toContain("src/site/ui/Heading.module.css");
  expect(files).toContain("src/app/globals.css");
  expect(
    files.flatMap((file) => listed(file, heavyWeights(readSource(file)))),
    "Set the weight with a token from src/styles/royal.css: nothing is heavier than --font-weight-focus (680)",
  ).toEqual([]);
});

test("no component of the public site uses Tailwind's bold classes", () => {
  const files = siteSourceFiles().filter((file) => /\.tsx?$/.test(file));
  expect(files).toContain("src/site/ui/Heading.tsx");
  expect(
    files.flatMap((file) => listed(file, boldClasses(readSource(file)))),
    "Use font-strong (640) or another weight token: nothing is heavier than 680",
  ).toEqual([]);
});

test("no stylesheet of the live Lesson sets a weight past 680", () => {
  const files = lessonSourceFiles().filter((file) => file.endsWith(".css"));
  expect(files).toContain("src/lesson-screen/lesson-screen.css");
  expect(
    files.flatMap((file) => listed(file, heavyWeights(readSource(file)))),
    "Set the weight with a token from src/styles/royal.css: nothing is heavier than --font-weight-focus (680)",
  ).toEqual([]);
});

test("no component of the live Lesson uses Tailwind's bold classes", () => {
  const files = lessonSourceFiles().filter((file) => /\.tsx?$/.test(file));
  expect(files).toContain("src/lesson-screen/lesson-screen.tsx");
  expect(files).toContain("src/widgets/building-block-views.tsx");
  expect(
    files.flatMap((file) => listed(file, boldClasses(readSource(file)))),
    "Use font-strong (640) or another weight token: nothing is heavier than 680",
  ).toEqual([]);
});

describe("the scan itself", () => {
  test("finds weights past 680, however they are written, and lets the rest through", () => {
    const css = [
      ".a { font-weight: var(--font-weight-strong); }",
      ".b { font-weight: 700; }",
      ".c { font-weight: bold; }",
      ".d { font-weight: bolder; }",
      ".e { font-weight: var(--font-weight-hero); }",
      ".f { font: 800 1rem/1 sans-serif; }",
      '.g { font-variation-settings: "wght" 750; }',
      ".h { font-weight: 680; font: inherit; }",
      "/* font-weight: 900 */",
      "@font-face { font-weight: 100 900; }",
      ".i { --font-weight-x: 900; font-weight: normal !important; }",
    ].join("\n");
    expect(heavyWeights(css).map((problem) => problem.line)).toEqual([
      2, 3, 4, 5, 6, 7,
    ]);
  });

  test("finds Tailwind's bold classes, with or without a variant", () => {
    expect(
      boldClasses(
        '<p className="text-sm md:font-bold font-semibold font-black">',
      ).map((problem) => problem.found),
    ).toEqual(["font-bold", "font-black"]);
  });
});
