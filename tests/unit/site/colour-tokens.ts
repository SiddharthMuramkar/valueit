// Reads the colour tokens of src/styles/royal.css as text. A token for both
// themes is written light-dark(<Paper>, <Slate>); a wash is mixed from another
// token, and an alias names one, so neither needs a second side of its own.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const royalCss = readFileSync(
  join(import.meta.dirname, "../../../src/styles/royal.css"),
  "utf8",
);

export type Theme = "light" | "dark";
export const themes: readonly Theme[] = ["light", "dark"];

/** What a --color-* token is written as. Names go without "--color-". */
export type Token =
  | { kind: "pair"; light: string; dark: string }
  | { kind: "wash"; of: string; percent: number }
  | { kind: "alias"; of: string }
  | { kind: "single"; value: string };

export type Declaration = { name: string; value: string };

/** Every custom property a stylesheet declares, comments left out. */
export function declarations(css: string): Declaration[] {
  const found: Declaration[] = [];
  for (const match of withoutComments(css).matchAll(
    /(--[a-z0-9-]+)\s*:\s*([^;{}]+);/g,
  )) {
    found.push({ name: match[1], value: tidy(match[2]) });
  }
  return found;
}

/** One space between words, none just inside brackets: as one line, whatever the formatter wrapped. */
function tidy(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/\(\s/g, "(")
    .replace(/\s\)/g, ")")
    .trim();
}

function withoutComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** The arguments of every light-dark() in a stylesheet, split at their own commas. */
export function lightDarkCalls(css: string): string[][] {
  const text = withoutComments(css);
  const calls: string[][] = [];
  for (const match of text.matchAll(/(?<![\w-])light-dark\(/g)) {
    calls.push(argumentsFrom(text, match.index + match[0].length));
  }
  return calls;
}

/** Splits what follows an opening parenthesis at its top-level commas, up to its close. */
function argumentsFrom(text: string, start: number): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = start;
  for (let at = start; at < text.length; at++) {
    const character = text[at];
    if (character === "(") depth++;
    else if (character === ")" && depth > 0) depth--;
    else if (character === ")" || (character === "," && depth === 0)) {
      parts.push(text.slice(from, at).replace(/\s+/g, " ").trim());
      from = at + 1;
      if (character === ")") return parts;
    }
  }
  throw new Error(`light-dark( at ${start} is never closed`);
}

const hex = /^#[0-9a-f]{6}$/;

/** What one --color-* value is written as. */
export function tokenOf(value: string): Token {
  const lower = value.toLowerCase();
  const pair = /^light-dark\((.*)\)$/.exec(lower);
  if (pair) {
    const sides = argumentsFrom(`${pair[1]})`, 0);
    if (sides.length === 2 && sides.every((side) => hex.test(side))) {
      return { kind: "pair", light: sides[0], dark: sides[1] };
    }
  }
  const wash =
    /^color-mix\(in srgb, var\(--color-([a-z0-9-]+)\) (\d+)%, transparent\)$/.exec(
      lower,
    );
  if (wash) return { kind: "wash", of: wash[1], percent: Number(wash[2]) };
  const alias = /^var\(--color-([a-z0-9-]+)\)$/.exec(lower);
  if (alias) return { kind: "alias", of: alias[1] };
  return { kind: "single", value: lower };
}

/** Every --color-* token, by name without the prefix. A later one replaces an earlier. */
export function colourTokens(css: string): Map<string, Token> {
  const tokens = new Map<string, Token>();
  for (const { name, value } of declarations(css)) {
    if (name.startsWith("--color-")) {
      tokens.set(name.slice("--color-".length), tokenOf(value));
    }
  }
  return tokens;
}

/** A token's hex in one theme. A single hex holds for both; an alias is followed. */
export function hexOf(
  tokens: ReadonlyMap<string, Token>,
  name: string,
  theme: Theme,
): string {
  const token = tokens.get(name);
  if (token?.kind === "pair") return token[theme];
  if (token?.kind === "alias") return hexOf(tokens, token.of, theme);
  if (token?.kind === "single" && hex.test(token.value)) return token.value;
  throw new Error(`--color-${name} has no plain hex in the ${theme} theme`);
}

export type Rgb = readonly [number, number, number];

/** A hex as red, green and blue, each 0 to 255. */
export function rgbOf(colour: string): Rgb {
  return [1, 3, 5].map((at) =>
    Number.parseInt(colour.slice(at, at + 2), 16),
  ) as unknown as Rgb;
}

/** A wash token laid over a surface, as the page draws it: mixed in sRGB. */
export function washOver(
  tokens: ReadonlyMap<string, Token>,
  wash: string,
  surface: string,
  theme: Theme,
): Rgb {
  const token = tokens.get(wash);
  if (token?.kind !== "wash") throw new Error(`--color-${wash} is not a wash`);
  const share = token.percent / 100;
  const top = rgbOf(hexOf(tokens, token.of, theme));
  const under = rgbOf(hexOf(tokens, surface, theme));
  return top.map(
    (channel, at) => share * channel + (1 - share) * under[at],
  ) as unknown as Rgb;
}

/** One sRGB channel, 0 to 255, as linear light. */
export function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Rounded to one place, as the spec prints its figures. */
export function onePlace(value: number): number {
  return Math.round(value * 10) / 10;
}
