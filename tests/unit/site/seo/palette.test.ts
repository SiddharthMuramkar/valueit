// Guard: src/site/seo/palette.ts mirrors src/styles/royal.css exactly.
// palette.inkQuiet must equal --color-ink-quiet, and so on.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { palette } from "@/site/seo/palette";

const royal = readFileSync(
  join(import.meta.dirname, "../../../../src/styles/royal.css"),
  "utf8",
);

function colourTokens(css: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const match of css.matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    tokens.set(match[1], match[2].trim().toLowerCase());
  }
  return tokens;
}

function tokenName(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

const tokens = colourTokens(royal);

test("royal.css has colour tokens to compare against", () => {
  expect(tokens.get("canvas")).toBeDefined();
});

test.each(Object.entries(palette))(
  "palette.%s matches royal.css",
  (key, value) => {
    const name = `--color-${tokenName(key)}`;
    expect(
      tokens.has(tokenName(key)),
      `palette.${key} in src/site/seo/palette.ts has no ${name} in src/styles/royal.css`,
    ).toBe(true);
    expect(
      value.toLowerCase(),
      `palette.${key} in src/site/seo/palette.ts is ${value}, but ${name} in src/styles/royal.css is ${tokens.get(tokenName(key))}`,
    ).toBe(tokens.get(tokenName(key)));
  },
);
