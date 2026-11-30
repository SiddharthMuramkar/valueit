// Guard: the public site's source files (src/site/**, src/app/(site)/**, and
// the top level of src/app) write no raw colour outside the token files, set
// no colour scheme, and write no emoji and no visitor sentence inline in a
// component. The live Lesson's (its page, src/lesson-screen/**, the Building
// blocks in src/widgets/** and src/notes/save-note.tsx) write no raw colour
// and set no colour scheme either.
// A failure reads:
//   <file>:<line> "<found>"  under a heading that names the rule.

import { describe, expect, test } from "vitest";
import {
  colourFiles,
  colourSchemes,
  emoji,
  inlineSentences,
  lessonSourceFiles,
  rawColours,
  readSource,
  type SourceProblem,
  siteSourceFiles,
} from "./source-scan";

const files = siteSourceFiles();
const lessonFiles = lessonSourceFiles();

function listed(problems: SourceProblem[]): string[] {
  return problems.map(({ file, line, found }) => `${file}:${line} "${found}"`);
}

const rawColourAdvice =
  "Raw colour: use a token from src/styles/royal.css (var(--color-…) or its Tailwind utility); outside CSS, import palette from src/site/seo/palette.ts";
const colourSchemeAdvice =
  "Colour scheme: the tokens are worked out on :root, so a scheme set here changes form controls but not colours. The theme is chosen in src/styles/theme.css only";

test("the guard finds the site's source", () => {
  expect(files).toContain("src/site/content/routes.ts");
  expect(files).toContain("src/app/layout.tsx");
  expect(files).toContain("src/app/not-found.module.css");
  expect(files).toContain("src/app/globals.css");
});

test("the guard finds the live Lesson's source", () => {
  expect(lessonFiles).toContain("src/app/accounting-101/[lesson]/page.tsx");
  expect(lessonFiles).toContain("src/lesson-screen/lesson-screen.tsx");
  expect(lessonFiles).toContain("src/lesson-screen/lesson-screen.css");
  expect(lessonFiles).toContain("src/notes/save-note.tsx");
  expect(lessonFiles).toContain("src/widgets/building-block-views.tsx");
});

describe.each(lessonFiles)("%s", (file) => {
  const text = readSource(file);

  test("uses no raw colour", () => {
    expect(listed(rawColours(file, text)), rawColourAdvice).toEqual([]);
  });

  test("sets no colour scheme", () => {
    expect(listed(colourSchemes(file, text)), colourSchemeAdvice).toEqual([]);
  });
});

describe.each(files)("%s", (file) => {
  const text = readSource(file);

  test("uses raw colours only in the designated token files", () => {
    const colours = listed(rawColours(file, text));
    if (colourFiles.has(file)) {
      expect(
        colours.length,
        "Remove the exemption if this file no longer defines colours",
      ).toBeGreaterThan(0);
      return;
    }
    expect(colours, rawColourAdvice).toEqual([]);
  });

  test("sets no colour scheme", () => {
    expect(listed(colourSchemes(file, text)), colourSchemeAdvice).toEqual([]);
  });

  test("has no emoji", () => {
    expect(
      listed(emoji(file, text)),
      "Emoji or pictograph: use an inline line icon instead",
    ).toEqual([]);
  });

  test("writes no visitor sentence inline", () => {
    expect(
      listed(inlineSentences(file, text)),
      "Inline visitor text: move it into a module under src/site/content/ (for example src/site/content/<page>.ts) and import it, so the word guard reads it",
    ).toEqual([]);
  });
});

describe("the scan itself", () => {
  test("finds raw colours and lets tokens and issue numbers through", () => {
    const css = ".a { color: #3d63db; background: rgb(0 0 0 / 0.5); }";
    expect(listed(rawColours("x.module.css", css))).toEqual([
      'x.module.css:1 "#3d63db"',
      'x.module.css:1 "rgb("',
    ]);
    expect(rawColours("x.module.css", ".a { color: #000; }")).toHaveLength(1);
    expect(
      rawColours(
        "x.tsx",
        '// Decided in (#100). <a href="#main">x</a> var(--color-accent)',
      ),
    ).toEqual([]);
    expect(rawColours("x.tsx", 'const c = "#fff";')).toHaveLength(1);
    expect(
      listed(
        rawColours("x.module.css", ".a { color: light-dark(red, blue); }"),
      ),
    ).toEqual(['x.module.css:1 "light-dark("']);
  });

  test("finds raw colours inside a Tailwind arbitrary value", () => {
    const classes =
      'className="shadow-[inset_0_2px_0_rgb(255_255_255/0.25)] ring-[0_0_0_1px_#111] text-[#123456] shadow-[inset_0_0_0_1px_var(--edge)]"';
    expect(listed(rawColours("x.tsx", classes))).toEqual([
      'x.tsx:1 "#111"',
      'x.tsx:1 "#123456"',
      'x.tsx:1 "rgb("',
    ]);
  });

  test("finds a colour scheme set in CSS or by a utility, and lets the media query through", () => {
    const css = [
      ".a { color-scheme: dark; }",
      "@media (prefers-color-scheme: dark) { .b { color: var(--color-ink); } }",
    ].join("\n");
    expect(listed(colourSchemes("x.module.css", css))).toEqual([
      'x.module.css:1 "color-scheme"',
    ]);
    expect(
      listed(colourSchemes("x.tsx", '<div className="flex scheme-dark" />')),
    ).toEqual(['x.tsx:1 "scheme-dark"']);
    expect(
      colourSchemes(
        "x.tsx",
        'export const viewport = { colorScheme: "light dark" };',
      ),
    ).toEqual([]);
  });

  test("finds emoji and lets typographic marks through", () => {
    expect(emoji("x.tsx", "const a = '\u{1F680}';")).toHaveLength(1);
    expect(emoji("x.tsx", "© 2026 → ×")).toEqual([]);
  });

  test("finds inline sentences and spoken attributes", () => {
    const source = [
      "export function A({ t }: { t: { x: string } }) {",
      "  return (",
      '    <section className="flex items-center gap-2 w-full">',
      "      <h1>Drag the bank loan</h1>",
      "      <p>{t.x}</p>",
      '      <p>{"Built for learning, not for advice."}</p>',
      '      <img alt="Two blocks" src="/a.png" />',
      '      <button type="button" aria-label={t.x}>OK</button>',
      "    </section>",
      "  );",
      "}",
    ].join("\n");
    expect(listed(inlineSentences("x.tsx", source))).toEqual([
      'x.tsx:4 "Drag the bank loan"',
      'x.tsx:6 "Built for learning, not for advice."',
      'x.tsx:7 "Two blocks"',
    ]);
  });
});
