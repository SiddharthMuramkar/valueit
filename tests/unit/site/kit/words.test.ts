// Every word a Widget shows, held to the site's rules.

import { expect, test } from "vitest";
import { registry } from "@/site/kit/registry";
import { amountsOf, startValues } from "@/site/kit/sums/links";
import { words } from "@/site/kit/words";

function allText(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    // Every way a sentence template is called: with words, counts or parts.
    const tries: unknown[][] = [["…", "…"], [1], [2], [["…", "…"]]];
    return tries.flatMap((args) => {
      try {
        return [String(value(...args))];
      } catch {
        return [];
      }
    });
  }
  if (Array.isArray(value)) return value.flatMap(allText);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(allText);
  }
  return [];
}

const shown = [
  ...allText(words),
  ...Object.values(registry).flatMap((def) => [
    def.title,
    ...def.controls.flatMap((control) => [
      control.label,
      control.phrase,
      ...(control.options ?? []),
    ]),
    ...amountsOf(def.model(startValues(def))).flatMap((amount) => [
      amount.name,
      amount.group ?? "",
      amount.belowZero ?? "",
    ]),
  ]),
];

const avoided = [
  "tutor",
  "assistant",
  "agent",
  "quiz",
  "exam",
  "module",
  "curriculum",
  "syllabus",
  "program",
  "programme",
  "platform",
  "learner",
  "user",
  "component",
  "tool",
  "bookmark",
  "chapter",
  "unit",
  "free",
  "subscribe",
  "plans",
  "pricing",
  "waitlist",
  "score",
  "grade",
  "certificate",
  "we",
];

test("no Widget word is one the glossary or the site's rules avoid", () => {
  for (const sentence of shown) {
    for (const word of avoided) {
      expect(sentence, `"${sentence}" says "${word}"`).not.toMatch(
        new RegExp(`\\b${word}(s|es)?\\b`, "i"),
      );
    }
  }
});

test("no exclamation marks, no American spellings of the site's words", () => {
  for (const sentence of shown) {
    expect(sentence).not.toContain("!");
    expect(sentence).not.toMatch(/\b(color|favor|center|organiz)/i);
  }
});

test("product words keep the glossary's capitals", () => {
  for (const sentence of shown) {
    expect(sentence).not.toMatch(/\b(chatbot|widget|lesson|topic|student)\b/);
  }
});
