// Guard: the signed-in pages (sign-in, waiting, the Topic page, Notes) take
// their type from the site's parts and tokens (docs/design-spec.md §9.9,
// §13 phase 8). Their source uses no raw Tailwind type utility, sets every
// weight with a token from src/styles/royal.css that is 680 or lighter, and
// writes no raw colour and no colour scheme. A failure reads:
//   <file>:<line> "<found>"
//
// What source cannot show (anything that inherits its weight, the Widgets a
// Note replays) is checked in the browser, in tests/e2e/signed-in-pages.spec.ts.

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  colourSchemes,
  rawColours,
  readSource,
  repoRoot,
  type SourceProblem,
} from "./content/source-scan";

/**
 * Every source file of the signed-in pages, from the repository's root,
 * except the sign-in service's own and the live Lesson's.
 */
function signedInSourceFiles(): string[] {
  const files: string[] = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(join(repoRoot, folder), {
      withFileTypes: true,
    })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(?:tsx?|css)$/.test(entry.name)) files.push(path);
    }
  };
  walk("src/app/waiting");
  walk("src/app/notes");
  for (const file of [
    "src/app/sign-in/page.tsx",
    "src/app/sign-in/page.module.css",
    "src/app/accounting-101/page.tsx",
    "src/app/accounting-101/page.module.css",
    "src/notes/student-line.tsx",
    "src/notes/student-line.module.css",
    "src/components/student-frame.tsx",
  ]) {
    if (existsSync(join(repoRoot, file))) files.push(file);
  }
  return files.sort();
}

/**
 * Tailwind's own type: its font sizes (text-sm, text-3xl, text-[19px]),
 * weights (font-semibold, font-bold), families (font-sans), letter-spacing
 * (tracking-tight) and line heights (leading-6), with or without a variant.
 */
const typeUtility =
  /(?<![\w-])(?:[\w-]+:)*!?(?:text-(?:xs|sm|base|lg|[2-9]?xl|\[[^\]\s]+\])|font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|sans|serif|mono)|tracking-[\w.[\]-]+|leading-[\w.[\]-]+)(?![\w-])/g;

function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split("\n").length;
}

function typeUtilities(file: string, text: string): SourceProblem[] {
  return [...text.matchAll(typeUtility)].map((match) => ({
    file,
    line: lineAt(text, match.index),
    found: match[0],
  }));
}

const heaviest = 680;

/** The weight tokens of royal.css, by name: "text" for --font-weight-text. */
const weightTokens: ReadonlyMap<string, number> = new Map(
  [
    ...readSource("src/styles/royal.css").matchAll(
      /--font-weight-([a-z-]+)\s*:\s*(\d+)\s*;/g,
    ),
  ].map((match) => [match[1], Number(match[2])]),
);

/** A weight set any other way than by a royal.css token of 680 or lighter. */
function untokenedWeights(file: string, css: string): SourceProblem[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, " "),
  );
  return [...text.matchAll(/(?<![\w-])font-weight\s*:\s*([^;{}]+)/g)]
    .filter((match) => {
      const token = match[1].trim().match(/^var\(--font-weight-([a-z-]+)\)$/);
      const weight = token ? weightTokens.get(token[1]) : undefined;
      return weight === undefined || weight > heaviest;
    })
    .map((match) => ({
      file,
      line: lineAt(text, match.index),
      found: match[0].trim(),
    }));
}

function listed(problems: SourceProblem[]): string[] {
  return problems.map(({ file, line, found }) => `${file}:${line} "${found}"`);
}

const files = signedInSourceFiles();

test("the guard finds the signed-in pages", () => {
  expect(files).toEqual(
    expect.arrayContaining([
      "src/app/sign-in/page.tsx",
      "src/app/waiting/page.tsx",
      "src/app/accounting-101/page.tsx",
      "src/app/notes/page.tsx",
      "src/app/notes/[id]/page.tsx",
      "src/notes/student-line.tsx",
    ]),
  );
  expect(files.some((file) => file.includes("[lesson]"))).toBe(false);
});

describe.each(files)("%s", (file) => {
  const text = readSource(file);

  test("uses no raw Tailwind type utility", () => {
    expect(
      listed(typeUtilities(file, text)),
      "Use the site's parts (Heading, Prose, Tag, the button look) or a token from src/styles/royal.css in a CSS module",
    ).toEqual([]);
  });

  test("sets every weight with a royal.css token of 680 or lighter", () => {
    expect(
      listed(untokenedWeights(file, text)),
      "Nothing is heavier than --font-weight-focus (680): use a --font-weight- token",
    ).toEqual([]);
  });

  test("writes no raw colour and no colour scheme", () => {
    expect([
      ...listed(rawColours(file, text)),
      ...listed(colourSchemes(file, text)),
    ]).toEqual([]);
  });
});

describe("the scan itself", () => {
  test("finds Tailwind's type utilities, with or without a variant, and lets the rest through", () => {
    const source =
      '<h1 className="text-3xl font-bold tracking-tight sm:text-lg leading-6 text-[19px] font-sans text-muted-foreground text-balance font-[family-name:x]">';
    expect(typeUtilities("x.tsx", source).map(({ found }) => found)).toEqual([
      "text-3xl",
      "font-bold",
      "tracking-tight",
      "sm:text-lg",
      "leading-6",
      "text-[19px]",
      "font-sans",
    ]);
  });

  test("finds a weight that is not a light enough token", () => {
    const css = [
      ".a { font-weight: var(--font-weight-strong); }",
      ".b { font-weight: 700; }",
      ".c { font-weight: var(--font-weight-made-up); }",
      "/* font-weight: 900 */",
      ".d { font-weight: bold; }",
    ].join("\n");
    expect(untokenedWeights("x.css", css).map(({ line }) => line)).toEqual([
      2, 3, 5,
    ]);
  });
});
