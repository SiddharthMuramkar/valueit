// The Widget's shell, rendered on the server: the controls around the
// picture, the sample label and Reset, and the live region.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { fill, readTyped, splitLabel } from "@/site/kit/shell/text";
import { Widget } from "@/site/kit/Widget";
import { words } from "@/site/kit/words";

describe("typing a figure", () => {
  test("reads the ways a Student writes an amount", () => {
    expect(readTyped("6,500")).toBe(6_500);
    expect(readTyped(" 6 500 ")).toBe(6_500);
    expect(readTyped("−1,000")).toBe(-1_000);
    expect(readTyped("12%")).toBe(12);
    expect(readTyped("$3000")).toBe(3_000);
    expect(readTyped("2.5")).toBe(2.5);
  });

  test("anything else is not a number", () => {
    for (const text of ["", "abc", "1-2", "--3", "1e5"]) {
      expect(readTyped(text), text).toBeNull();
    }
  });
});

test("fills a line's places and leaves unknown ones", () => {
  expect(
    fill(words.shell.stepDown, { control: "Bank loan", step: "1,000" }),
  ).toBe("Bank loan, down 1,000");
  expect(fill("{a} {b}", { a: "x" })).toBe("x {b}");
});

test("sets the first word of the sample label apart", () => {
  const [first, rest] = splitLabel(words.sampleLabel);
  expect(first).toBe("Sample.");
  expect(`${first} ${rest}`).toBe(words.sampleLabel);
});

describe("<Widget /> shell", () => {
  const markup = renderToStaticMarkup(
    <Widget id="balance-sheet" sample controls={["loan"]} />,
  );

  test("puts − and + either side of the range, named with their step", () => {
    expect(markup).toContain('aria-label="Bank loan, down 1,000"');
    expect(markup).toContain('aria-label="Bank loan, up 1,000"');
  });

  test("gives the amount a field to type in, described by the range", () => {
    expect(markup).toMatch(
      /<input[^>]*inputMode="decimal"|inputmode="decimal"/,
    );
    expect(markup).toContain("from 0 to 8,000, by 1,000 at a time");
    expect(markup).toMatch(/aria-describedby="[^"]+"/);
  });

  test("a stepper at an end stays in the tab order and says it is unavailable", () => {
    const atEnd = renderToStaticMarkup(
      <Widget id="balance-sheet" controls={["loan"]} start={{ loan: 8_000 }} />,
    );
    expect(atEnd).toMatch(
      /<button[^>]*aria-label="[^"]*up 1,000"[^>]*aria-disabled="true"/,
    );
    expect(atEnd).not.toMatch(/<button[^>]*disabled=""/);
  });

  test("says it is a sample in its head, with Reset", () => {
    expect(markup).toContain("<b>Sample.</b>");
    expect(markup).toMatch(/<button type="button"[^>]*>Reset<\/button>/);
    const plain = renderToStaticMarkup(<Widget id="balance-sheet" />);
    expect(plain).not.toContain(">Reset<");
  });

  test("prints only the first part of a short sample note, and says the rest to a screen reader", () => {
    const [first, rest] = splitLabel(words.sampleLabel);
    const short = renderToStaticMarkup(
      <Widget id="balance-sheet" sample sampleNote="short" />,
    );
    expect(short).toContain(`<b>${first}</b>`);
    const hidden = /<span class="([^"]*)">([^<]*)<\/span><\/p>/.exec(short);
    expect(hidden?.[1]).toMatch(/visuallyHidden/);
    expect(hidden?.[2]).toBe(rest);
    expect(markup).toMatch(/<b>Sample\.<\/b> <span class="[^"]*sampleRest/);
    expect(markup).toMatch(
      /<p class="[^"]*sampleFoot[^"]*" aria-hidden="true">/,
    );
  });

  test("keeps one polite, atomic status, empty on the server", () => {
    expect(markup).toMatch(
      /<p[^>]*role="status" aria-live="polite" aria-atomic="true"><\/p>/,
    );
  });

  test("a control carries the series it moves, for its fill and its swatch", () => {
    expect(markup).toMatch(
      /<div[^>]*data-control="loan"[^>]*data-series="owes"/,
    );
    const split = renderToStaticMarkup(
      <Widget id="sale-split" controls={["price"]} />,
    );
    // The sale price moves no single series: its "cart" grey draws in ink.
    expect(split).toMatch(
      /<div[^>]*data-control="price"[^>]*data-series="cart"/,
    );
  });

  test("marks each step under the groove when there are 20 steps or fewer", () => {
    const ticks = (html: string) =>
      html.match(/<span class="[^"]*_notch_[^"]*"/g) ?? [];
    // Bank loan: 0 to 8,000 by 1,000, a tick at each of its nine places.
    expect(ticks(markup)).toHaveLength(9);
    // Value lost: 0 to 5,000 by 500, ten steps and eleven places.
    expect(
      ticks(
        renderToStaticMarkup(<Widget id="balance-sheet" controls={["lost"]} />),
      ),
    ).toHaveLength(11);
    // Sale price: 0 to 20,000 by 500 is 40 steps, too many to mark.
    expect(
      ticks(
        renderToStaticMarkup(<Widget id="sale-split" controls={["price"]} />),
      ),
    ).toHaveLength(0);
  });

  test("lands its blocks on first paint only when asked", () => {
    expect(markup).not.toContain('data-arrive="now"');
    expect(
      renderToStaticMarkup(<Widget id="balance-sheet" arrival="now" />),
    ).toContain('data-arrive="now"');
  });
});

describe("the line that answers", () => {
  const said = (
    <>
      Both sides grew by <strong>1,000</strong>, to 12,000.
    </>
  );
  const statuses = (html: string) => html.match(/role="status"/g) ?? [];

  test("has no place in the Widget unless the page gives it a sentence", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" controls={["loan"]} announce={false} />,
    );
    expect(statuses(markup)).toHaveLength(0);
    expect(markup).not.toContain("↳");
  });

  test("given one, it is the Widget's last row: a status that keeps its lines", () => {
    const markup = renderToStaticMarkup(
      <Widget
        id="balance-sheet"
        controls={["loan"]}
        sample
        answer={said}
        answerLines={3}
      />,
    );
    const status = markup.match(/<p [^>]*role="status"[^>]*>(.*?)<\/p>/);
    expect(status?.[0]).toContain("--lines:3");
    expect(status?.[1]).toContain("Both sides grew by <strong>1,000</strong>");
    // After the ledger, the controls and Reset, and after the sample note's
    // footnote on a phone too: nothing else below it.
    const at = markup.indexOf('role="status"');
    expect(at).toBeGreaterThan(markup.indexOf('type="range"'));
    expect(at).toBeGreaterThan(markup.indexOf("Left for Maya"));
    expect(markup.slice(at)).not.toMatch(
      /<(?:p|div|ul|button)\b(?![^>]*role="status")/,
    );
  });

  test("leads with the hooked arrow, which a screen reader does not hear", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" controls={["loan"]} answer={said} />,
    );
    expect(markup).toMatch(
      /<span[^>]*aria-hidden="true"[^>]*>↳<\/span><p [^>]*role="status"/,
    );
    expect(markup).toContain("--lines:2");
  });

  test("speaks for the Widget: its own live region stays quiet", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" controls={["loan"]} answer={said} />,
    );
    expect(statuses(markup)).toHaveLength(1);
    expect(markup).not.toContain('aria-live="polite"');
  });
});
