import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { NoteCard } from "@/site/lesson/parts";
import { RuledRows } from "@/site/ui/RuledRows";
import { Steps } from "@/site/ui/Steps";

// The parts the signed-in pages add to the site's own (docs/design-spec.md
// §9.9): the step a person is on, the list of Lessons, the Note card.

const steps = [
  { key: "ask", text: "Ask" },
  { key: "wait", text: "Wait" },
  { key: "open", text: "Open" },
];

/** The opening tag of each <li>, in order. */
function itemsOf(html: string): string[] {
  return [...html.matchAll(/<li [^>]*>/g)].map(([tag]) => tag);
}

describe("steps on the split line", () => {
  test("the step a person is on is marked as the current one, and only that one", () => {
    const html = renderToStaticMarkup(<Steps steps={steps} current="wait" />);

    const items = itemsOf(html);
    expect(items).toHaveLength(3);
    expect(items.map((tag) => tag.includes('aria-current="step"'))).toEqual([
      false,
      true,
      false,
    ]);
  });

  test("without a current step, none is marked", () => {
    const html = renderToStaticMarkup(<Steps steps={steps} />);

    expect(html).not.toContain("aria-current");
  });
});

test("ruled rows with no heading of their own can be named", () => {
  const html = renderToStaticMarkup(
    <RuledRows
      as="ol"
      label="Lessons"
      rows={[{ key: "1", number: 1, label: "First", value: "Next" }]}
    />,
  );

  expect(html).toMatch(/^<ol aria-label="Lessons"/);
});

describe("a Note card", () => {
  // Made-up words, about Maya's coffee cart.
  const parts = {
    head: <span>Lesson 1, idea 2 · 30 November 2026</span>,
    sentences: <p>The loan and the machine arrive together.</p>,
    own: <span>My share stays put.</span>,
  };

  /** The text a reader meets, in order, with each element's edge as "|". */
  function textOf(html: string): string {
    return html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
  }

  test("reads the Lesson and the day, then what was kept, then the Student's own line", () => {
    const html = renderToStaticMarkup(<NoteCard {...parts} />);

    expect(html).toMatch(/^<article /);
    expect(textOf(html)).toBe(
      "|Lesson 1, idea 2 · 30 November 2026|The loan and the machine arrive together.|My share stays put.|",
    );
  });

  test("anything else it holds, such as its Widget, comes after what was kept and before the own line", () => {
    const html = renderToStaticMarkup(
      <NoteCard {...parts}>
        <figure>The cart balance sheet</figure>
      </NoteCard>,
    );

    expect(textOf(html)).toBe(
      "|Lesson 1, idea 2 · 30 November 2026|The loan and the machine arrive together.|The cart balance sheet|My share stays put.|",
    );
  });

  test("in the list of Notes the whole card is one link to its Note", () => {
    const html = renderToStaticMarkup(
      <NoteCard {...parts} href="/notes/made-up" />,
    );

    expect(html).toMatch(/^<a [^>]*href="\/notes\/made-up"/);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<\/a>$/);
  });

  test("on its own page the card is a region named by what it holds", () => {
    const html = renderToStaticMarkup(
      <NoteCard {...parts} label="Chatbot answer" />,
    );

    expect(html).toMatch(/^<section aria-label="Chatbot answer"/);
  });
});
