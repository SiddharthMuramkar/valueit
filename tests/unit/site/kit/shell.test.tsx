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

  test("lands its blocks on first paint only when asked", () => {
    expect(markup).not.toContain('data-arrive="now"');
    expect(
      renderToStaticMarkup(<Widget id="balance-sheet" arrival="now" />),
    ).toContain('data-arrive="now"');
  });
});
