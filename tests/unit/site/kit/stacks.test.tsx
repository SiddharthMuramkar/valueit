// The stacks block: signed layout on one scale, the ledger as the one place
// a balance sheet's figures print, and the variants pages place.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { topics } from "@/site/content/course";
import { stacksLedger } from "@/site/kit/kinds/stacks";
import { layStack } from "@/site/kit/kinds/stacks/layout";
import { ZeroSheet } from "@/site/kit/kinds/stacks/ZeroSheet";
import { widgetIds } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";
import { writtenLessonsByTopic } from "@/site/sections/course/written-lessons";
import { pictureOf } from "./helpers";

describe("layStack", () => {
  test("positive amounts stack from the floor; the top is the total", () => {
    const at = layStack(
      [
        { key: "cash", value: 2_000 },
        { key: "cart", value: 4_000 },
        { key: "machine", value: 5_000 },
      ],
      10_000,
    );
    expect(at.parts.map(({ o, v }) => [o, v])).toEqual([
      [0, 0.2],
      [0.2, 0.4],
      [0.6, 0.5],
    ]);
    expect(at.top).toBeCloseTo(1.1);
    expect(at.holed).toBe(false);
  });

  test("a negative amount sinks the base and becomes a hole beside it", () => {
    const at = layStack(
      [
        { key: "equity", value: -1_000 },
        { key: "owes", value: 5_000 },
      ],
      10_000,
    );
    const [hole, owes] = at.parts;
    expect(hole).toMatchObject({ hole: true, sunk: false });
    expect(hole.o).toBeCloseTo(-0.1);
    expect(hole.v).toBeCloseTo(0.1);
    // Owes the bank keeps its full height from −1,000 to 4,000.
    expect(owes).toMatchObject({ hole: false, sunk: true });
    expect(owes.o).toBeCloseTo(-0.1);
    expect(owes.v).toBeCloseTo(0.5);
    expect(at.top).toBeCloseTo(0.4);
    expect(at.base).toBeCloseTo(0.1);
    expect(at.holed).toBe(true);
  });
});

describe("the balance sheet's ledger", () => {
  test("has every block with its group, and no total rows", () => {
    const groups = stacksLedger(pictureOf("balance-sheet") as never);
    expect(groups.map((group) => group.name)).toEqual([
      "Owns",
      "Owes + what's left",
    ]);
    expect(groups.every((group) => group.total === undefined)).toBe(true);
    expect(groups[0].rows.map((row) => [row.name, row.note])).toEqual([
      ["Cash", "current asset"],
      ["Cart", "fixed asset"],
      ["Coffee machine", "fixed asset"],
    ]);
  });

  test("the Course and a Lesson have none: their drawing says itself", () => {
    expect(stacksLedger(pictureOf("course-scale") as never)).toEqual([]);
    expect(stacksLedger(pictureOf("lesson-minutes") as never)).toEqual([]);
  });
});

describe("drawing", () => {
  test("faces carry names, never amounts, where a ledger prints them", () => {
    const markup = renderToStaticMarkup(<Widget id="balance-sheet" />);
    const drawing = markup.slice(
      markup.indexOf('aria-hidden="true" data-count'),
      markup.indexOf("</div></div></div>", markup.indexOf("data-count")),
    );
    expect(drawing).toContain("Coffee machine");
    expect(drawing).not.toContain(">5,000<");
  });

  test("only blocks a control on show moves carry a grip", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" controls={["loan"]} />,
    );
    const grips = [...markup.matchAll(/<div[^>]*data-grip[^>]*>/g)]
      .map((match) => match[0].match(/data-spring="([^"]+)"/)?.[1])
      .sort();
    expect(grips).toEqual(["machine", "owes"]);
  });

  test("lays flat on request, and the minutes always", () => {
    expect(
      renderToStaticMarkup(<Widget id="balance-sheet" lay="flat" />),
    ).toContain('data-lay="flat"');
    expect(renderToStaticMarkup(<Widget id="lesson-minutes" />)).toMatch(
      /class="[^"]*picture[^"]*" data-lay="flat"/,
    );
  });

  test("the Course: one slab a Lesson of each fixed Topic, each written Lesson Plan's marked, provisional Topics dashed", () => {
    // Read from the Plans on disk, as the pages read them, so the test does
    // not need changing each time a Lesson Plan is written.
    const written = writtenLessonsByTopic();
    const fixed = topics.filter((topic) => !topic.provisional);
    const markup = renderToStaticMarkup(
      <Widget id="course-scale" given={written} />,
    );
    expect(markup.match(/class="[^"]*slab[^s"]*"/g)).toHaveLength(
      fixed.reduce((sum, topic) => sum + topic.lessonCount, 0),
    );
    expect(markup.match(/data-marked/g) ?? []).toHaveLength(
      fixed.reduce((sum, topic) => sum + written[topic.key].length, 0),
    );
    expect(written["accounting-101"]).toContain(1);
    expect(markup.match(/data-plan/g)).toHaveLength(2);
    expect(markup).toContain("about");
  });

  test("the Course with nothing given marks no slab", () => {
    const markup = renderToStaticMarkup(<Widget id="course-scale" />);
    expect(markup).not.toContain("data-marked");
    expect(markup).not.toContain("with a written Lesson Plan");
  });

  test("the 404's sheet: two empty plans, 0 = 0, named for a screen reader", () => {
    const markup = renderToStaticMarkup(<ZeroSheet name="Two empty stacks" />);
    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Two empty stacks"');
    expect(markup.match(/data-empty/g)).toHaveLength(5);
    expect(markup.match(/<strong><span>0<\/span><\/strong>/g)).toHaveLength(2);
  });

  test("two-ways-of-paying is gone", () => {
    expect(widgetIds).not.toContain("two-ways-of-paying");
  });
});
