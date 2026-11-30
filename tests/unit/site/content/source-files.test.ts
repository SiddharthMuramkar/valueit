// Guard: the public site's source files (src/site/**, src/app/(site)/**,
// src/app/*.ts(x)) write no raw colour outside the token files, no emoji, and
// no visitor sentence inline in a component. A failure reads:
//   <file>:<line> "<found>"  under a heading that names the rule.

import { describe, expect, test } from "vitest";
import {
  colourFiles,
  emoji,
  inlineSentences,
  rawColours,
  readSource,
  type SourceProblem,
  siteSourceFiles,
} from "./source-scan";

const files = siteSourceFiles();

function listed(problems: SourceProblem[]): string[] {
  return problems.map(({ file, line, found }) => `${file}:${line} "${found}"`);
}

test("the guard finds the site's source", () => {
  expect(files).toContain("src/site/content/routes.ts");
  expect(files).toContain("src/app/layout.tsx");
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
    expect(
      colours,
      "Raw colour: use a token from src/styles/royal.css (var(--color-…) or its Tailwind utility); outside CSS, import palette from src/site/seo/palette.ts",
    ).toEqual([]);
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
