import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { layStack } from "@/site/kit/kinds/switch/Floor";
import { Widget } from "@/site/kit/Widget";
import { words } from "@/site/kit/words";

const seen = (markup: string) => markup.replaceAll("&#x27;", "'");

const count = (markup: string, pattern: RegExp) =>
  markup.match(pattern)?.length ?? 0;

describe("laying signed parts (rule 1)", () => {
  test("a negative sinks the base and is a hole; the top is the total", () => {
    const laid = layStack(
      [
        { key: "cash", value: -1_000 },
        { key: "cart", value: 3_000 },
      ],
      { max: 9_000, min: -1_000 },
    );
    expect(laid.parts[0]).toMatchObject({ hole: true, o: -0.1, v: 0.1 });
    expect(laid.parts[1]).toMatchObject({ hole: false, o: -0.1, v: 0.3 });
    expect(laid.top).toBeCloseTo(0.2);
  });
});

describe("two-way switch (W5)", () => {
  test("at what it cost: no outlines, the machine under its own name", () => {
    const markup = renderToStaticMarkup(<Widget id="cost-or-estimate" />);
    expect(markup).toContain('data-chosen="0"');
    expect(count(markup, /class="[^"]*ghost/g)).toBe(0);
    expect(seen(markup)).not.toContain(words["cost-or-estimate"].face);
  });

  test("at today's estimate: the face says so, its top is dashed, two outlines keep the cost", () => {
    const markup = renderToStaticMarkup(
      <Widget id="cost-or-estimate" start={{ recorded: 1, estimate: 6_000 }} />,
    );
    expect(markup).toContain('data-chosen="1"');
    expect(seen(markup)).toContain(words["cost-or-estimate"].face);
    expect(markup).toContain("data-guess");
    expect(count(markup, /class="[^"]*ghost/g)).toBe(2);
    expect(markup).toContain("17,500");
  });

  test("the switch is a radio pair named by its legend", () => {
    const markup = renderToStaticMarkup(<Widget id="cost-or-estimate" />);
    expect(count(markup, /type="radio"/g)).toBe(2);
    expect(seen(markup)).toContain(words["cost-or-estimate"].switchName);
  });
});

describe("side by side (W6)", () => {
  test("each sheet heads with its own total, the ledger marks shared rows both, and a tick per machine", () => {
    const markup = renderToStaticMarkup(
      <Widget id="two-machines" start={{ top: 8_000, often: 1_500 }} />,
    );
    expect(count(markup, /class="[^"]*tick/g)).toBe(2);
    expect(markup).toContain("A buyer would pay 8,000");
    expect(markup).toContain("A buyer would pay 1,500");
    expect(count(markup, />11,000</g)).toBeGreaterThanOrEqual(4);
    expect(count(markup, /\bboth\b/g)).toBeGreaterThanOrEqual(2);
  });
});

describe("bridge (W4)", () => {
  test("reads as an ordered list in three groups, from 2,000 to 5,500", () => {
    const markup = renderToStaticMarkup(<Widget id="cash-bridge" />);
    const list = markup.slice(markup.indexOf("<ol"));
    expect(list).toContain("Cash at the start 2,000");
    expect(list).toContain("Operations +12,500");
    expect(list).toContain("Investing −3,000");
    expect(list).toContain("Financing −6,000");
    expect(list).toContain("Change in cash +3,500");
    expect(list).toContain("Cash at the end 5,500");
  });

  test("a loss is a hole step, named as the deck says", () => {
    const markup = renderToStaticMarkup(
      <Widget id="cash-bridge" start={{ sales: 25_000 }} />,
    );
    expect(markup).toMatch(/− Loss [\d,]+/);
    expect(markup).toContain("data-hole");
  });

  test("rises and falls differ by more than colour: sign and direction", () => {
    const markup = renderToStaticMarkup(<Widget id="cash-bridge" />);
    expect(markup).toContain("+10,500");
    expect(markup).toContain("−5,000");
    expect(count(markup, /data-fall/g)).toBe(3);
  });
});
