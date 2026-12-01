// Finds every string a content module exports, so the word rules can read
// what a visitor reads. Values are walked through objects and arrays;
// functions are called with the sample arguments below.

import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

export const repoRoot = join(import.meta.dirname, "../../../..");

/** Every module whose exported strings a visitor can read or hear. */
export function contentFiles(): string[] {
  const files: string[] = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name)) files.push(path);
    }
  };
  walk(join(repoRoot, "src/site/content"));
  for (const words of [
    "src/site/kit/words.ts",
    "src/site/lesson/parts/words.ts",
  ]) {
    const path = join(repoRoot, words);
    if (existsSync(path)) files.push(path);
  }
  return files.map((path) => relative(repoRoot, path)).sort();
}

/**
 * Object keys whose strings are addresses or identifiers, never shown as
 * words. Add a key here only when no visitor can read its value.
 */
export const machineKeys: ReadonlySet<string> = new Set([
  "key",
  "id",
  "slug",
  "kind",
  "href",
  "path",
  "url",
  "asOf",
  "signInHref",
]);

/**
 * Sample arguments for exported functions that take arguments, by
 * "<file>#<export path>". Each list of arguments is one call. A function that
 * takes arguments and is missing here fails the guard, so no sentence can hide
 * inside one.
 */
export const sampleCalls: Readonly<Record<string, readonly unknown[][]>> = {
  "src/site/content/routes.ts#route": [
    ["home"],
    ["sampleLesson"],
    ["widgets"],
    ["course"],
    ["about"],
    ["access"],
    ["privacy"],
  ],
  "src/site/content/status.ts#accessButtonFor": [[null], ["/sign-in"]],
  "src/site/content/course.ts#isLessonOpen": [
    ["accounting-101", 1],
    ["fundamentals-of-finance", 16],
  ],
  "src/site/content/course.ts#isLessonOpenIn": [
    [[], "accounting-101", 1],
    [[{ topic: "accounting-101", lesson: 1 }], "statistics-for-finance", 1],
  ],
  "src/site/kit/words.ts#words.chatbotSet": [["the bank loan", "8,000"]],
  "src/site/kit/words.ts#words.figure": [["Owns", "14,000"]],
  "src/site/kit/words.ts#words.announcement": [
    [["Coffee machine 8,000", "Owes the bank 8,000"]],
  ],
  "src/site/kit/words.ts#words.units.lessons": [[1], [12]],
  "src/site/kit/words.ts#words.units.minutes": [[1], [25]],
};

export type VisitorString = { file: string; where: string; text: string };

/** A value that is an address, not words. */
function isAddress(text: string): boolean {
  return /^(?:\/|#|https?:|mailto:)/.test(text);
}

export async function visitorStrings(file: string): Promise<{
  strings: VisitorString[];
  missingSamples: string[];
  failedCalls: string[];
}> {
  const loaded: Record<string, unknown> = await import(
    pathToFileURL(join(repoRoot, file)).href
  );
  const strings: VisitorString[] = [];
  const missingSamples: string[] = [];
  const failedCalls: string[] = [];
  const seen = new Set<unknown>();

  const visit = (value: unknown, where: string, key: string) => {
    if (typeof value === "string") {
      if (!machineKeys.has(key) && !isAddress(value)) {
        strings.push({ file, where, text: value });
      }
      return;
    }
    if (typeof value === "function") {
      const calls = value.length === 0 ? [[]] : sampleCalls[`${file}#${where}`];
      if (!calls) {
        missingSamples.push(`${file}#${where}`);
        return;
      }
      for (const args of calls) {
        const call = `${where}(${JSON.stringify(args).slice(1, -1)})`;
        let result: unknown;
        try {
          result = value(...args);
        } catch (error) {
          failedCalls.push(`${file}#${call}: ${String(error)}`);
          continue;
        }
        visit(result, call, key);
      }
      return;
    }
    if (value === null || typeof value !== "object" || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        visit(item, `${where}[${index}]`, key);
      });
      return;
    }
    for (const [childKey, child] of Object.entries(value)) {
      visit(child, `${where}.${childKey}`, childKey);
    }
  };

  for (const [name, value] of Object.entries(loaded)) {
    visit(value, name, name);
  }
  return { strings, missingSamples, failedCalls };
}
