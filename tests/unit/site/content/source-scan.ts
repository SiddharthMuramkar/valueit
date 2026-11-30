// Reads the public site's source files as text and finds raw colours, emoji
// and visitor sentences written inline instead of coming from content.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseSync, Visitor } from "vite";

export const repoRoot = join(import.meta.dirname, "../../../..");

export type SourceProblem = { file: string; line: number; found: string };

/** The only files allowed to write a colour value. */
export const colourFiles: ReadonlySet<string> = new Set([
  "src/styles/royal.css",
  "src/site/seo/palette.ts",
]);

/**
 * Inline visitor text that is allowed, by file and exact text, with why.
 * Keep this short; the honest fix is almost always to move the words into
 * src/site/content/.
 */
export const allowedInlineText: readonly {
  file: string;
  text: string;
  why: string;
}[] = [];

/** Adds every .ts, .tsx and .css file under a folder, at any depth, to `files`. */
function walk(folder: string, files: string[]) {
  if (!existsSync(folder)) return;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) walk(path, files);
    else if (/\.(?:tsx?|css)$/.test(entry.name)) files.push(path);
  }
}

/** Every source file of the public site. */
export function siteSourceFiles(): string[] {
  const files: string[] = [];
  walk(join(repoRoot, "src/site"), files);
  walk(join(repoRoot, "src/app/(site)"), files);
  for (const entry of readdirSync(join(repoRoot, "src/app"), {
    withFileTypes: true,
  })) {
    if (entry.isFile() && /\.(?:tsx?|css)$/.test(entry.name)) {
      files.push(join(repoRoot, "src/app", entry.name));
    }
  }
  return files.map((path) => relative(repoRoot, path)).sort();
}

/**
 * Every source file of the live Lesson: its page, its screen, the Building
 * blocks it draws and the button that saves a Note from it. Their words are the
 * live Lesson's own, so only the colour and weight rules read them.
 */
export function lessonSourceFiles(): string[] {
  const files = [
    join(repoRoot, "src/app/accounting-101/[lesson]/page.tsx"),
    join(repoRoot, "src/notes/save-note.tsx"),
  ];
  walk(join(repoRoot, "src/lesson-screen"), files);
  walk(join(repoRoot, "src/widgets"), files);
  return files.map((path) => relative(repoRoot, path)).sort();
}

export function readSource(file: string): string {
  return readFileSync(join(repoRoot, file), "utf8");
}

function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split("\n").length;
}

// A colour may follow "_", which a Tailwind arbitrary value writes for a
// space, as in shadow-[inset_0_2px_0_rgb(255_255_255/0.25)].
const hexColour =
  /(?<![\p{L}\p{N}&#])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/giu;
const colourFunction =
  /(?<![\p{L}\p{N}-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|light-dark)\(/giu;

/**
 * Hex colours and colour functions. A run of digits alone, such as an issue
 * number written "(#100)", counts only in CSS, straight after a quote, or
 * inside a Tailwind arbitrary value.
 */
export function rawColours(file: string, text: string): SourceProblem[] {
  const problems: SourceProblem[] = [];
  for (const match of text.matchAll(hexColour)) {
    const digitsOnly = /^#\d+$/.test(match[0]);
    const before = text.slice(0, match.index).trimEnd().at(-1) ?? "";
    if (digitsOnly && !file.endsWith(".css") && !/["'`[_]/.test(before)) {
      continue;
    }
    problems.push({ file, line: lineAt(text, match.index), found: match[0] });
  }
  for (const match of text.matchAll(colourFunction)) {
    problems.push({ file, line: lineAt(text, match.index), found: match[0] });
  }
  return problems;
}

/**
 * A colour scheme set as a CSS property or by Tailwind's scheme- utilities.
 * The tokens are worked out on :root, so a scheme set anywhere else changes
 * form controls and scroll bars but not the colours: the theme is chosen in
 * src/styles/theme.css alone. A prefers-color-scheme query is not a setting,
 * and neither is the viewport's colorScheme, which names the meta tag.
 */
const colourScheme =
  /(?<![\w-])(?:color-scheme|scheme-(?:normal|light|dark|light-dark|only-light|only-dark))(?![\w-])/gu;

export function colourSchemes(file: string, text: string): SourceProblem[] {
  return [...text.matchAll(colourScheme)].map((match) => ({
    file,
    line: lineAt(text, match.index),
    found: match[0],
  }));
}

/** Typographic marks Unicode counts as pictographs; they are not emoji. */
const typographicMarks = new Set("©®™↔↕↖↗↘↙↩↪");

export function emoji(file: string, text: string): SourceProblem[] {
  return [...text.matchAll(/\p{Extended_Pictographic}|\u{FE0F}/gu)]
    .filter((match) => !typographicMarks.has(match[0]))
    .map((match) => ({
      file,
      line: lineAt(text, match.index),
      found: match[0],
    }));
}

/** Attributes a visitor reads or hears. Any words in them come from content. */
const spokenAttributes = new Set([
  "alt",
  "title",
  "placeholder",
  "label",
  "aria-label",
  "aria-description",
  "aria-roledescription",
  "aria-valuetext",
  "aria-placeholder",
]);

function wordCount(text: string): number {
  return text.match(/\p{L}[\p{L}'’-]*/gu)?.length ?? 0;
}

type Node = { type: string; start: number; end: number };
type Literal = Node & { value: unknown };
type Template = Node & {
  expressions: unknown[];
  quasis: { value: { cooked: string | null } }[];
};

/**
 * Visitor words written inside a component: JSX text of three or more words,
 * a string child of three or more words, and any words in an attribute a
 * visitor reads or hears (alt, aria-label, title...).
 */
export function inlineSentences(file: string, text: string): SourceProblem[] {
  if (!file.endsWith(".tsx")) return [];
  const parsed = parseSync(file, text);
  if (parsed.errors.length > 0) {
    return [
      {
        file,
        line: 1,
        found: `the guard could not parse this file: ${parsed.errors[0].message}`,
      },
    ];
  }
  const problems: SourceProblem[] = [];
  const report = (node: Node, words: string) => {
    const trimmed = words.replace(/\s+/g, " ").trim();
    const allowed = allowedInlineText.some(
      (entry) => entry.file === file && entry.text === trimmed,
    );
    if (!allowed) {
      problems.push({ file, line: lineAt(text, node.start), found: trimmed });
    }
  };
  const stringOf = (node: Node): string | undefined => {
    if (node.type === "Literal") {
      const { value } = node as Literal;
      return typeof value === "string" ? value : undefined;
    }
    if (node.type === "TemplateLiteral") {
      const template = node as Template;
      if (template.expressions.length > 0) return undefined;
      return template.quasis.map((part) => part.value.cooked ?? "").join("");
    }
    return undefined;
  };
  const children = (node: { children: Node[] }) => {
    for (const child of node.children) {
      if (child.type === "JSXText") {
        const words = (child as Literal).value as string;
        if (wordCount(words) >= 3) report(child, words);
      } else if (child.type === "JSXExpressionContainer") {
        const inside = (child as Node & { expression: Node }).expression;
        const words = stringOf(inside);
        if (words !== undefined && wordCount(words) >= 3) report(child, words);
      }
    }
  };
  new Visitor({
    JSXElement: children,
    JSXFragment: children,
    JSXAttribute(node) {
      const name =
        node.name.type === "JSXIdentifier" ? node.name.name : undefined;
      if (name === undefined || !spokenAttributes.has(name) || !node.value) {
        return;
      }
      const value =
        node.value.type === "JSXExpressionContainer"
          ? (node.value.expression as Node)
          : (node.value as Node);
      const words = stringOf(value);
      if (words !== undefined && wordCount(words) >= 1) report(value, words);
    },
  }).visit(parsed.program);
  return problems;
}
