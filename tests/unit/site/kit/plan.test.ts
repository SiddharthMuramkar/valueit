// The seven Lesson Widgets read against the merged Lesson 1 Plan itself, so
// the public samples cannot drift from it: the same controls, ranges, steps
// and starts; every setting the Plan states giving its figures; and every
// figure the Plan's own working gives, across the controls' ranges.

import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  type LessonPlan,
  readLessonPlan,
} from "@/lesson-plans/read-lesson-plan";
import { nameKey, workOutFigures } from "@/lesson-plans/work-out-figures";
import { registry } from "@/site/kit/registry";
import { startValues } from "@/site/kit/sums/links";
import type { Values, WidgetDef } from "@/site/kit/types";
import { reachable } from "./helpers";

function lessonOne(): LessonPlan {
  const reading = readLessonPlan(
    readFileSync(
      "docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md",
      "utf8",
    ),
  );
  if (!reading.ok) throw new Error("Lesson 1's Plan does not read");
  return reading.plan;
}

const plan = lessonOne();
const lessonWidgets = Object.values(registry).filter(
  (def): def is WidgetDef & { plan: NonNullable<WidgetDef["plan"]> } =>
    def.plan !== undefined,
);

function briefOf(def: WidgetDef & { plan: { brief: string } }) {
  const brief = plan.widgetBriefs.find((each) => each.id === def.plan.brief);
  if (!brief) throw new Error(`The Plan has no ${def.plan.brief}`);
  return brief;
}

/** The registry's values as the Plan's settings, by the Plan's names. */
function asPlanSettings(def: WidgetDef, values: Values) {
  const set: Record<string, number> = {};
  for (const control of def.controls) {
    if (control.options || !control.planName) continue;
    set[control.planName] ??= values[control.key];
  }
  return set;
}

function figuresByKey(figures: Readonly<Record<string, number>>) {
  return new Map(
    Object.entries(figures).map(([name, value]) => [nameKey(name), value]),
  );
}

test("all seven Widget briefs of Lesson 1 have a sample", () => {
  expect(lessonWidgets.map((def) => def.plan.brief).sort()).toEqual([
    "W1",
    "W2",
    "W3",
    "W4",
    "W5",
    "W6",
    "W7",
  ]);
});

describe.each(lessonWidgets.map((def) => [def.plan.brief, def] as const))(
  "%s",
  (_, def) => {
    const brief = briefOf(def);

    test("has the Plan's controls, ranges, steps and starts", () => {
      for (const control of def.controls) {
        expect(
          brief.controls.map((each) => each.name),
          `${control.key} names a control the Plan has`,
        ).toContain(control.planName);
      }
      for (const planned of brief.controls) {
        const ours = def.controls.filter((c) => c.planName === planned.name);
        expect(ours.length, `a control for ${planned.name}`).toBeGreaterThan(0);
        for (const control of ours) {
          if (planned.kind === "switch") {
            expect(control.options).toEqual(planned.options);
            expect(control.options?.[control.start]).toBe(planned.startsAt);
            continue;
          }
          expect([control.min, control.max, control.step]).toEqual([
            planned.from,
            planned.to,
            planned.step,
          ]);
          expect(Boolean(control.percent)).toBe(planned.percent);
          if (planned.startsAt === undefined) {
            // The Plan gives no start: ours must at least be on the range.
            expect(control.start).toBeGreaterThanOrEqual(planned.from);
            expect(control.start).toBeLessThanOrEqual(planned.to);
          } else {
            expect(control.start).toBe(planned.startsAt);
          }
        }
      }
    });

    test.each(brief.settings.map((setting) => [setting.name, setting]))(
      "gives the Plan's figures: %s",
      (_name, setting) => {
        const values: Record<string, number> = { ...startValues(def) };
        for (const { amount, value } of setting.sets) {
          for (const control of def.controls) {
            if (
              control.planName &&
              nameKey(control.planName) === nameKey(amount)
            ) {
              values[control.key] = value;
            }
          }
        }
        const ours = figuresByKey(def.plan.figures(values));
        for (const given of setting.gives) {
          expect(ours.get(nameKey(given.amount)), given.amount).toBeCloseTo(
            given.value,
            6,
          );
        }
      },
    );

    test("works out every figure as the Plan's own working does, across the range", () => {
      for (const values of reachable(def, 2_000)) {
        const theirs = workOutFigures(brief, asPlanSettings(def, values));
        const ours = figuresByKey(def.plan.figures(values));
        for (const { name } of brief.amounts) {
          expect(
            ours.get(nameKey(name)),
            `${name} at ${JSON.stringify(values)}`,
          ).toBeCloseTo(theirs[name], 6);
        }
      }
    });
  },
);
