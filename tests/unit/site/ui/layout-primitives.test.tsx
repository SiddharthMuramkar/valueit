import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Frame } from "@/site/ui/Frame";
import { RuledRows } from "@/site/ui/RuledRows";
import { Split } from "@/site/ui/Split";
import { Stage } from "@/site/ui/Stage";
import { Steps } from "@/site/ui/Steps";
import { fitsInWindow } from "@/site/ui/StickyColumn";
import { Table } from "@/site/ui/Table";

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

describe("a column that stays in view", () => {
  test("is asked for: a split keeps neither column in view by itself", () => {
    const html = renderToStaticMarkup(
      <Split second={<i>stage</i>}>
        <b>text</b>
      </Split>,
    );

    expect(html).not.toContain("data-sticky");
  });

  test("can be the text column, beside its stage", () => {
    const html = renderToStaticMarkup(
      <Split sticky="text" second={<i>stage</i>}>
        <b>text</b>
      </Split>,
    );

    expect(html).toMatch(/<div [^>]*data-sticky=""[^>]*><b>text<\/b><\/div>/);
    expect(html.match(/data-sticky/g)).toHaveLength(1);
  });

  test("can be the second column, beside the text", () => {
    const html = renderToStaticMarkup(
      <Split sticky="second" second={<i>facts</i>}>
        <b>text</b>
      </Split>,
    );

    expect(html).toMatch(/<div [^>]*data-sticky=""[^>]*><i>facts<\/i><\/div>/);
    expect(html.match(/data-sticky/g)).toHaveLength(1);
  });

  test("is not claimed to fit before the browser has measured it", () => {
    const html = renderToStaticMarkup(
      <Split sticky="text" second={<i>stage</i>}>
        <b>text</b>
      </Split>,
    );

    expect(html).not.toContain("data-fits");
  });

  test("fits when it ends inside the window, stopped under the header", () => {
    // 1180 by 820, the header 64px and --s5 under it: it stops 88px down.
    expect(fitsInWindow(600, 88, 820)).toBe(true);
    expect(fitsInWindow(732, 88, 820)).toBe(true);
  });

  test("does not fit when it is taller than the window less that offset", () => {
    expect(fitsInWindow(733, 88, 820)).toBe(false);
    expect(fitsInWindow(1400, 88, 820)).toBe(false);
  });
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

describe("a stage's head", () => {
  const reset = { label: "Reset", onReset: () => {} };

  test("reads title, then tag, then Reset, before the Widget", () => {
    const html = renderToStaticMarkup(
      <Stage
        title="Who gets paid first"
        titleLevel={2}
        tag={<span>Sample</span>}
        reset={reset}
      >
        <i>blocks</i>
      </Stage>,
    );

    expect(textOf(html)).toBe("|Who gets paid first|Sample|Reset|blocks|");
  });

  test("draws Reset as a button that submits nothing", () => {
    const html = renderToStaticMarkup(
      <Stage reset={reset}>
        <i>blocks</i>
      </Stage>,
    );

    expect(html).toMatch(/<button type="button"[^>]*>Reset<\/button>/);
  });

  test("can carry a tag alone", () => {
    const html = renderToStaticMarkup(
      <Stage tag={<span>Recording</span>}>
        <i>blocks</i>
      </Stage>,
    );

    expect(textOf(html)).toBe("|Recording|blocks|");
    expect(html).not.toContain("<button");
  });

  test("is left out when there is nothing to put in it", () => {
    const bare = renderToStaticMarkup(
      <Stage>
        <i>blocks</i>
      </Stage>,
    );

    expect(bare).toMatch(/^<div data-stage="" [^>]*><i>blocks<\/i><\/div>$/);
  });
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

describe("a table", () => {
  const rows = (
    <>
      <thead>
        <tr>
          <th scope="col">What is kept</th>
          <th scope="col">For how long</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Your name</th>
          <td>Not decided yet</td>
        </tr>
      </tbody>
    </>
  );

  test("is a table named by its heading, holding the rows the page gives it", () => {
    const html = renderToStaticMarkup(<Table labelledBy="kept">{rows}</Table>);

    expect(html).toMatch(/^<table aria-labelledby="kept" [^>]*><thead>/);
    expect(textOf(html)).toBe(
      "|What is kept|For how long|Your name|Not decided yet|",
    );
  });

  test("keeps its header row in view only when asked", () => {
    const asked = renderToStaticMarkup(<Table stickyHead>{rows}</Table>);
    const plain = renderToStaticMarkup(<Table>{rows}</Table>);

    expect(asked).toMatch(/^<table class="[^"]*_stickyHead_/);
    expect(plain).not.toContain("_stickyHead_");
  });
});
