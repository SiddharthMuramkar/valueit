// The buildability gate. Every Widget brief of every Lesson Plan is built the
// way the scripted stand-in builds a brief it has nothing hand-written for,
// and its Widget must pass the Widget check, show the figures its Plan states
// for its first setting with the places after the point the Plan writes them
// with, and keep every finance rule's call within A2UI's five calls deep
// (`tests/buildability.ts`). A brief that fails says which Plan,
// which Widget and which amount, so whoever writes a Plan learns here that a
// brief cannot be built.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import {
  readLessonPlan,
  type WidgetBrief,
} from "@/lesson-plans/read-lesson-plan";
import { whyItCannotBeBuilt } from "../buildability";

const folder = "docs/lesson-plans";
const plans = readdirSync(folder, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".md"))
  .sort();

type ToBuild = { where: string; name: string; brief?: WidgetBrief };

/** Every brief of every Plan, or the Plan alone where it cannot be read. */
const briefs = plans.flatMap((file): ToBuild[] => {
  const where = path.join(folder, file);
  const reading = readLessonPlan(readFileSync(where, "utf8"));
  if (!reading.ok) return [{ where, name: "its Widget briefs" }];
  return reading.plan.widgetBriefs.map((brief) => ({
    where,
    name: `${brief.id} · ${brief.title}`,
    brief,
  }));
});

test("there are Widget briefs to build", () => {
  expect(briefs.length).toBeGreaterThan(0);
});

test.each(briefs)("$where, $name, can be built", ({ where, brief }) => {
  if (!brief) {
    throw new Error(`${where} cannot be read: pnpm check:plans says why.`);
  }
  const why = whyItCannotBeBuilt(where, brief);
  if (why) throw new Error(why);
});

describe("the gate fails a brief that cannot be built, naming the Plan, the Widget and the amount", () => {
  const where = "tests/fixtures/lesson-plans/made-up.md";

  /** The lemonade stand's only brief, as read, changed as a test needs. */
  function lemonadeStand(change: (brief: WidgetBrief) => void = () => {}) {
    const reading = readLessonPlan(readFileSync(where, "utf8"));
    if (!reading.ok) throw new Error("The lemonade stand cannot be read");
    const brief = structuredClone(reading.plan.widgetBriefs[0]);
    change(brief);
    return brief;
  }

  test("the made-up brief itself can be built", () => {
    expect(whyItCannotBeBuilt(where, lemonadeStand())).toBeUndefined();
  });

  test("a figure the Widget works out other than as the Plan states it", () => {
    const brief = lemonadeStand(({ settings: [first] }) => {
      first.gives[0] = { amount: "Profit", value: 760, written: "760" };
    });

    expect(whyItCannotBeBuilt(where, brief)).toBe(
      `${where}, W1 · The stand's day:\n  The Plan says Profit is 760 for "A usual day", but the Widget works out 750.`,
    );
  });

  test("a Widget that fails the Widget check", () => {
    const brief = lemonadeStand(({ controls: [sales] }) => {
      if (sales.kind === "amount") sales.startsAt = 2500;
    });

    expect(whyItCannotBeBuilt(where, brief)).toBe(
      `${where}, W1 · The stand's day:\n  It fails the Widget check: The AmountSlider "slider_sales" (Sales) starts at 2500, outside its range of 0 to 2000.`,
    );
  });

  test("a figure the Plan writes with more places after the point than a FigureTable can", () => {
    const brief = lemonadeStand(({ settings: [first] }) => {
      first.gives[0] = { amount: "Profit", value: 750, written: "750.00000" };
    });

    expect(whyItCannotBeBuilt(where, brief)).toBe(
      `${where}, W1 · The stand's day:\n  The Plan writes Profit as 750.00000 for "A usual day", with 5 places after the point, but the Widget writes it with 4, the most a FigureTable writes: round it to 4.`,
    );
  });

  test("a brief whose first setting moves more sliders than the pane holds", () => {
    // Twenty more sliders, each moved by the first setting: beside the
    // figures' table, the pane has room for sixteen.
    const brief = lemonadeStand(({ controls, settings: [first] }) => {
      for (let n = 1; n <= 20; n += 1) {
        const name = `Extra ${n}`;
        controls.push({
          kind: "amount",
          name,
          from: 0,
          to: 10,
          step: 1,
          percent: false,
        });
        first.sets.push({ amount: name, value: 1 });
      }
    });

    expect(whyItCannotBeBuilt(where, brief)).toBe(
      [
        `${where}, W1 · The stand's day:`,
        ...[17, 18, 19, 20].map(
          (n) => `  Extra ${n} has no slider to set for "A usual day".`,
        ),
      ].join("\n"),
    );
  });

  test("an amount that cannot be worked out within five calls deep", () => {
    // Tax on the tax, again and again: Tax is two calls deep, Tax 5 six.
    const brief = lemonadeStand(({ amounts }) => {
      amounts.push(
        ...[2, 3, 4, 5].map((n) => ({
          kind: "rule" as const,
          name: `Tax ${n}`,
          rule: "tax" as const,
          from: [n === 2 ? "Tax" : `Tax ${n - 1}`, "Tax rate"],
        })),
      );
    });

    expect(whyItCannotBeBuilt(where, brief)).toBe(
      `${where}, W1 · The stand's day:\n  It cannot be built as written: working out Tax 5 takes 6 finance-rule calls, one inside another, even with every sum's amounts put straight into one add or subtract, and A2UI allows 5.`,
    );
  });
});
