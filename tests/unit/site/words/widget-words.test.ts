// Guard: every word a sample Widget puts on screen passes the word rules in
// word-rules.ts. The words live in src/site/kit/words.ts, which
// visitor-words.test.ts reads; this reads them again as the registry and the
// kind renderers put them together: titles, control labels and choices,
// amount and stack names, ledger rows and the figures read out after a change,
// at the starting values and at both ends of every control, and with each
// sample of what a page hands the Widget besides its controls.

import { describe, expect, test } from "vitest";
import { topics } from "@/site/content/course";
import { kinds } from "@/site/kit/kinds";
import { registry } from "@/site/kit/registry";
import { startValues } from "@/site/kit/sums/links";
import type {
  Given,
  KindModule,
  Picture,
  Values,
  WidgetDef,
  WidgetId,
} from "@/site/kit/types";
import { widgetIds } from "@/site/kit/types";
import { words } from "@/site/kit/words";
import { writtenLessonsByTopic } from "@/site/sections/course/written-lessons";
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

/**
 * What a page may hand a Widget besides its controls, by Widget; each entry
 * is one `given`, and every Widget is read with none as well. The Course to
 * scale is handed the Lessons whose Lesson Plan is written, and its sentence
 * for a screen reader names them only when some are: so it is read with the
 * Plans on disk as the pages read them, with a few in two Topics, and with
 * every Lesson of every Topic that has titles, whatever is on disk today.
 */
const givens: Partial<Record<WidgetId, readonly Given[]>> = {
  "course-scale": [
    writtenLessonsByTopic(),
    { "accounting-101": [1], "statistics-for-finance": [3, 4] },
    Object.fromEntries(
      topics.map((topic) => [
        topic.key,
        topic.lessons.map((_, index) => index + 1),
      ]),
    ),
  ],
};

function shownBy(def: WidgetDef): string[] {
  const kind = kinds[def.kind] as KindModule;
  const pictures: Picture[] = [undefined, ...(givens[def.id] ?? [])].flatMap(
    (given) => valueSets(def).map((values) => def.model(values, given)),
  );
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

test("the Course to scale is read whole, its written Lesson Plans and all", () => {
  const said = shownBy(registry["course-scale"]).filter((text) =>
    text.includes(words["course-scale"].written),
  );
  // At least the two fixed samples above; the Plans on disk add one when
  // any is written.
  expect(said.length).toBeGreaterThanOrEqual(2);
});
