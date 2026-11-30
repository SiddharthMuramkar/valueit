// The step-down to profit (W3) as it draws: the cascade, the marks, a loss.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { layLines, StepDownDrawing } from "@/site/kit/kinds/step-down";
import { registry } from "@/site/kit/registry";
import { startValues } from "@/site/kit/sums/links";
import type { StepDownPicture } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";

const def = registry["year-step-down"];
const span = def.scaleMax - def.scaleMin;

function picture(set: Record<string, number> = {}): StepDownPicture {
  const drawn = def.model({ ...startValues(def), ...set });
  if (drawn.kind !== "step-down") throw new Error("not a step-down");
  return drawn;
}

function text(markup: string): string {
  return markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

function drawn(changed: ReadonlySet<string>, set = {}) {
  return renderToStaticMarkup(
    <StepDownDrawing
      id="year-step-down"
      picture={picture(set)}
      scale={{ max: def.scaleMax, min: def.scaleMin }}
      unit="dollars"
      lit={new Set()}
      changed={changed}
      grips={{}}
      values={startValues(def)}
      set={() => {}}
      lastBy={null}
      build="done"
      lay="stand"
    />,
  );
}

describe("the step-down to profit", () => {
  test("sales, costs and profit lines each wear their own colour", () => {
    const series = Object.fromEntries(
      picture().lines.map((line) => [line.key, line.series]),
    );
    expect(series.sales).toBe("sales");
    expect(series.rent).toBe("costs");
    expect(series.interest).toBe("costs");
    expect(series.tax).toBe("costs");
    expect(series["net-income"]).toBe("profit");
  });

  test("each cost hangs back from where the line above it ended", () => {
    const laid = layLines(picture(), span);
    const byKey = new Map(laid.map((each) => [each.line.key, each]));
    const rent = byKey.get("rent");
    expect(rent && rent.o + rent.v).toBeCloseTo(26_000 / span, 9);
    const tax = byKey.get("tax");
    expect(tax && tax.o + tax.v).toBeCloseTo(14_000 / span, 9);
    expect(byKey.get("net-income")?.o).toBe(0);
  });

  test("tells a screen reader the year as a table of Line, Amount and Change", () => {
    const markup = renderToStaticMarkup(<Widget id="year-step-down" />);
    expect(markup).toContain('<th scope="col">Line</th>');
    expect(markup).toContain('<th scope="col">Change</th>');
    expect(markup.match(/<th scope="row">/g)).toHaveLength(11);
    expect(text(markup)).toContain("Tax at 25%");
    expect(text(markup)).toContain("What is left for Maya");
  });

  test("after a change, the profit lines it did not touch say unchanged", () => {
    const markup = drawn(new Set(["rent", "operating-profit"]));
    expect(markup.match(/data-changed="true"/g)).toHaveLength(2);
    // Gross profit, taxable income and net income did not move.
    expect(text(markup).match(/unchanged/g)?.length).toBeGreaterThanOrEqual(3);
  });

  test("at rest nothing is marked", () => {
    expect(text(drawn(new Set()))).not.toContain("unchanged");
  });

  test("a profit line below zero is a hole named Loss, and there is no tax on it", () => {
    const markup = drawn(new Set(), { sales: 20_000, costOfSales: 20_000 });
    const seen = text(markup);
    expect(seen).toContain("Loss");
    expect(seen).toContain("0, no tax on a loss");
    const losses = markup.match(/<div[^>]*data-loss="true"[^>]*>/g) ?? [];
    expect(losses).toHaveLength(3);
    for (const row of losses) expect(row).toContain('data-role="result"');
  });
});
