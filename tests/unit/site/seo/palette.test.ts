// Guard: every colour token in src/styles/royal.css holds both themes, and
// src/site/seo/palette.ts mirrors them exactly.
//
// A token is written light-dark(<Paper>, <Slate>), each side a six-digit hex.
// The few written any other way are listed below, each with why; any other
// value fails, so no token can be left in one theme. palette.light and
// palette.dark hold the same keys: palette.dark.inkQuiet must equal the Slate
// side of --color-ink-quiet, and so on.

import { describe, expect, test } from "vitest";
import { palette } from "@/site/seo/palette";
import {
  colourTokens,
  declarations,
  hexOf,
  lightDarkCalls,
  royalCss,
  type Token,
  themes,
  tokenOf,
} from "../colour-tokens";

/** Mixed from ink or a state's edge, so they hold both themes already. */
const washes: Record<string, { of: string; percent: number }> = {
  wash: { of: "ink", percent: 6 },
  "wash-strong": { of: "ink", percent: 10 },
  "correct-wash": { of: "correct-edge", percent: 10 },
};

const series = [
  "equity",
  "cash",
  "machine",
  "owes",
  "cart",
  "grinder",
  "sales",
  "costs",
  "profit",
];

/** Names for another token. */
const aliases: Record<string, string> = {
  // The accent is ink: these names are kept so the parts using them need not change.
  "accent-text": "ink",
  "accent-wash": "wash-strong",
  // Retiring. The blocks ticket (#96) stops drawing the extrusion and the
  // scale ticket (#102) the dot grid; the sweep (#112) empties this part.
  dot: "line",
  ...Object.fromEntries(
    series.flatMap((name) => [
      [`${name}-top`, `${name}-edge`],
      [`${name}-side`, `${name}-edge`],
    ]),
  ),
};

/** One hex for both themes, by design. */
const sameInBothThemes = new Set([
  // The label on a face: white on every face but profit, in both themes.
  "on-data",
  // The one face too light for white takes the darkest ink, in both themes.
  "on-profit",
]);

/**
 * Slate only: the live Lesson's royal blue, read by the pin in
 * src/styles/theme.css that keeps the live Lesson on Slate. Its own ticket
 * (#103) gives it Ledger's colours and removes these with the pin.
 */
const slateOnly = new Set([
  "lesson-accent",
  "lesson-accent-hi",
  "lesson-accent-lo",
  "lesson-accent-text",
  "lesson-on-accent",
]);

const tokens = colourTokens(royalCss);

function kebab(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

describe("the parser", () => {
  test("reads values across lines, past comments and nested brackets", () => {
    const css = [
      "/* --color-gone: light-dark(#000000, #ffffff); */",
      "@theme static {",
      "  --color-a: light-dark(#F5F7F9, #0a0f1c); /* a comment */",
      "  --color-b: color-mix(",
      "    in srgb,",
      "    var(--color-a) 6%,",
      "    transparent",
      "  );",
      "  --color-c: var(--color-a);",
      "  --color-d: #ffffff;",
      "  --color-e: light-dark(rgb(0 0 0 / 0.5), #ffffff);",
      "}",
      ":root {",
      "  --shadow-x:",
      "    0 1px 2px light-dark(rgb(21 31 50 / 0.04), transparent),",
      "    0 2px 4px light-dark(rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.6));",
      "}",
    ].join("\n");
    expect(Object.fromEntries(colourTokens(css))).toEqual({
      a: { kind: "pair", light: "#f5f7f9", dark: "#0a0f1c" },
      b: { kind: "wash", of: "a", percent: 6 },
      c: { kind: "alias", of: "a" },
      d: { kind: "single", value: "#ffffff" },
      e: { kind: "single", value: "light-dark(rgb(0 0 0 / 0.5), #ffffff)" },
    });
    expect(lightDarkCalls(css)).toEqual([
      ["#F5F7F9", "#0a0f1c"],
      ["rgb(0 0 0 / 0.5)", "#ffffff"],
      ["rgb(21 31 50 / 0.04)", "transparent"],
      ["rgb(0 0 0 / 0.4)", "rgb(0 0 0 / 0.6)"],
    ]);
  });

  test("does not take a token written for one theme as one for both", () => {
    expect(tokenOf("light-dark(#ffffff)").kind).toBe("single");
    expect(tokenOf("light-dark(#ffffff, #000000, #111111)").kind).toBe(
      "single",
    );
    expect(tokenOf("#0a0f1c").kind).toBe("single");
  });
});

test("royal.css writes the colours for both themes", () => {
  const pairs = [...tokens.values()].filter((token) => token.kind === "pair");
  // Appendix A of docs/design-spec.md holds 41 tokens written light-dark().
  expect(pairs.length).toBeGreaterThanOrEqual(41);
});

test("each colour token is declared once", () => {
  const names = declarations(royalCss)
    .map(({ name }) => name)
    .filter((name) => name.startsWith("--color-"));
  expect(names.filter((name, at) => names.indexOf(name) !== at)).toEqual([]);
});

test("every light-dark() in royal.css has a Paper side and a Slate side", () => {
  const calls = lightDarkCalls(royalCss);
  expect(calls.length).toBeGreaterThan(0);
  for (const sides of calls) {
    expect(sides, `light-dark(${sides.join(", ")})`).toHaveLength(2);
  }
});

describe.each([...tokens.entries()])("--color-%s", (name, token: Token) => {
  test("holds both themes", () => {
    if (token.kind === "pair") return;
    if (token.kind === "wash") {
      expect(
        washes[name],
        `--color-${name} is a wash nobody listed: mix it from a token here, or write light-dark(<Paper>, <Slate>)`,
      ).toEqual({ of: token.of, percent: token.percent });
      expect(tokens.get(token.of)?.kind).toBe("pair");
      return;
    }
    if (token.kind === "alias") {
      expect(
        aliases[name],
        `--color-${name} names a token, and nobody listed it: write light-dark(<Paper>, <Slate>)`,
      ).toBe(token.of);
      expect(tokens.has(token.of), `--color-${token.of}`).toBe(true);
      return;
    }
    const listed = sameInBothThemes.has(name) || slateOnly.has(name);
    expect(
      listed,
      `--color-${name} is written for one theme only (${token.value}): write light-dark(<Paper>, <Slate>)`,
    ).toBe(true);
    expect(token.value).toMatch(/^#[0-9a-f]{6}$/);
  });
});

test("every token listed above is still in royal.css", () => {
  for (const name of [
    ...Object.keys(washes),
    ...Object.keys(aliases),
    ...sameInBothThemes,
    ...slateOnly,
  ]) {
    expect(
      tokens.has(name),
      `--color-${name} is listed in this guard but gone from royal.css: remove it from the list`,
    ).toBe(true);
  }
});

test("palette.light and palette.dark hold the same keys", () => {
  expect(Object.keys(palette.dark)).toEqual(Object.keys(palette.light));
  expect(Object.keys(palette.light).length).toBeGreaterThan(0);
});

describe.each(themes)("palette.%s", (theme) => {
  test.each(Object.entries(palette[theme]))(
    "%s matches royal.css",
    (key, value) => {
      const name = kebab(key);
      expect(
        tokens.has(name),
        `palette.${theme}.${key} in src/site/seo/palette.ts has no --color-${name} in src/styles/royal.css`,
      ).toBe(true);
      expect(
        value.toLowerCase(),
        `palette.${theme}.${key} in src/site/seo/palette.ts is ${value}, but --color-${name} in src/styles/royal.css is ${hexOf(tokens, name, theme)} in this theme`,
      ).toBe(hexOf(tokens, name, theme));
    },
  );
});
