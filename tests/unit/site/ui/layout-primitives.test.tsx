import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Frame } from "@/site/ui/Frame";
import { ResultSentence } from "@/site/ui/ResultSentence";
import { RuledRows } from "@/site/ui/RuledRows";
import { Split } from "@/site/ui/Split";
import { Stage } from "@/site/ui/Stage";
import { Steps } from "@/site/ui/Steps";

function textOf(html: string): string {
  return html.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
}

test("ruled rows pair each label with its figure", () => {
  const html = renderToStaticMarkup(
    <RuledRows
      rows={[
        { key: "drag", label: "Dragging a block", value: "At once" },
        { key: "reply", label: "A reply", value: "Half a minute or more" },
        {
          key: "build",
          label: "A reply that builds a Widget",
          value: "Longer",
        },
      ]}
    />,
  );

  expect(html).toMatch(/^<dl /);
  expect(html.match(/<dt /g)).toHaveLength(3);
  expect(html.match(/<dd /g)).toHaveLength(3);
  expect(textOf(html)).toBe(
    "|Dragging a block|At once|A reply|Half a minute or more|A reply that builds a Widget|Longer|",
  );
});

test("ruled rows can be a numbered list of Lessons", () => {
  const html = renderToStaticMarkup(
    <RuledRows
      as="ol"
      rows={[
        { key: "1", number: 1, label: "First", value: "Not open yet" },
        { key: "12", number: 12, label: "Twelfth" },
      ]}
    />,
  );

  expect(html).toMatch(/^<ol /);
  expect(html.match(/<li /g)).toHaveLength(2);
  expect(textOf(html)).toBe("|1|First|Not open yet|12|Twelfth|");
});

test("steps are numbered in order", () => {
  const html = renderToStaticMarkup(
    <Steps
      steps={[
        { key: "ask", text: "Ask" },
        { key: "wait", text: "Wait", detail: "The owner decides." },
        { key: "open", text: "Open" },
      ]}
    />,
  );

  expect(html).toMatch(/^<ol /);
  expect(textOf(html)).toBe("|1|Ask|2|Wait|The owner decides.|3|Open|");
});

test("a result sentence is a status region that keeps its lines", () => {
  const html = renderToStaticMarkup(
    <ResultSentence lines={3}>Both sides grow.</ResultSentence>,
  );

  expect(html).toMatch(/^<p role="status"/);
  expect(html).toContain('style="--lines:3"');
  expect(html).toContain(">Both sides grow.</p>");
});

test("a split puts the text before the second column", () => {
  const html = renderToStaticMarkup(
    <Split second={<i>stage</i>}>
      <b>text</b>
    </Split>,
  );

  expect(html.indexOf("<b>text</b>")).toBeLessThan(
    html.indexOf("<i>stage</i>"),
  );
});

test("a stage is marked as one, with its title and slot", () => {
  const html = renderToStaticMarkup(
    <Stage title="Stacks" titleLevel={2} slot={<span>Sample</span>}>
      <i>blocks</i>
    </Stage>,
  );

  expect(html).toMatch(/^<div data-stage="" /);
  expect(html).toMatch(/<h2 [^>]*>Stacks<\/h2>/);
  expect(textOf(html)).toBe("|Stacks|Sample|blocks|");
});

test("a frame shows its strip, then the words, then the raised pane", () => {
  const html = renderToStaticMarkup(
    <Frame stripStart="Recording" stripEnd="Sample" stage={<i>widget</i>}>
      <b>words</b>
    </Frame>,
  );

  expect(textOf(html)).toBe("|Recording|Sample|words|widget|");
  expect(html).toMatch(/<div data-stage="" [^>]*><i>widget<\/i><\/div>/);
});
