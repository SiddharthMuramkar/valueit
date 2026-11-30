// Guard: every word a sample Widget puts on screen passes the word rules in
// word-rules.ts. The words live in src/site/kit/words.ts, which
// visitor-words.test.ts reads; this reads them again as the registry and the
// kind renderers put them together: titles, control labels and choices,
// amount and stack names, ledger rows and the figures read out after a change,
// at the starting values and at both ends of every control.

import { describe, expect, test } from "vitest";
import { kinds } from "@/site/kit/kinds";
import { registry } from "@/site/kit/registry";
import { startValues } from "@/site/kit/sums/links";
import type { KindModule, Picture, Values, WidgetDef } from "@/site/kit/types";
import { widgetIds } from "@/site/kit/types";
import { wordProblems } from "./word-rules";

/** Keys whose strings name code, never words a visitor reads. */
const machineKeys = new Set(["key", "kind", "series", "role", "unit", "id"]);

function strings(value: unknown, key = ""): string[] {
  if (typeof value === "string") return machineKeys.has(key) ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((item) => strings(item, key));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([child, item]) =>
      strings(item, child),
    );
  }
  return [];
}

/** The values at the start, and with each control at its lowest and highest. */
function valueSets(def: WidgetDef): Values[] {
  const start = startValues(def);
  return [
    start,
    ...def.controls.flatMap((control) => [
      { ...start, [control.key]: control.min },
      { ...start, [control.key]: control.max },
    ]),
  ];
}

function shownBy(def: WidgetDef): string[] {
  const kind = kinds[def.kind] as KindModule;
  const pictures: Picture[] = valueSets(def).map((values) => def.model(values));
  return [
    def.title,
    ...def.controls.flatMap(({ label, phrase, options }) => [
      label,
      phrase,
      ...(options ?? []),
    ]),
    ...pictures.flatMap((picture) => [
      ...strings(picture),
      ...strings(kind.ledger?.(picture) ?? []),
      ...strings(kind.headlines(picture)),
    ]),
  ];
}

describe.each(widgetIds)("the %s Widget", (id) => {
  test("every word it shows keeps the site's word rules", () => {
    const shown = [...new Set(shownBy(registry[id]))];
    expect(shown.length).toBeGreaterThan(0);
    const failures = shown.flatMap((text) =>
      wordProblems(text).map(
        (problem) =>
          `${id}: "${problem.found}" breaks "${problem.rule}" (${problem.why}) in: ${problem.sentence}`,
      ),
    );
    expect(failures, "Rewrite it in src/site/kit/words.ts").toEqual([]);
  });
});
