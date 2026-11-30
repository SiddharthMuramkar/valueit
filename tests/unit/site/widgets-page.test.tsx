import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import WidgetsPage from "@/app/(site)/widgets/page";
import { widgetsPage } from "@/site/content/widgets";
import { registry } from "@/site/kit/registry";
import { startingValues } from "@/site/kit/state";
import { fill } from "@/site/sections/widgets/fill";
import { sampleOrder, samples } from "@/site/sections/widgets/samples";

const html = renderToStaticMarkup(<WidgetsPage />);

function textOf(markup: string): string {
  return markup.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
}

function resultAtRest(key: string): string {
  const sample = samples.find((each) => each.key === key);
  if (!sample) throw new Error(key);
  const values = startingValues(registry[sample.widget].controls, sample.start);
  return renderToStaticMarkup(<>{fill(sample.result(values), false)}</>);
}

test("seven samples, each with an anchor its link points at", () => {
  expect(sampleOrder).toHaveLength(7);
  for (const { anchor } of sampleOrder) {
    expect(html).toContain(`href="#${anchor}"`);
    expect(html).toContain(`id="${anchor}"`);
  }
  expect(html.match(/<figure /g)).toHaveLength(7);
});

test("interest and the two ways of paying stay off the page", () => {
  expect(html).not.toContain('data-widget="two-ways-of-paying"');
  expect(html).not.toContain("Interest rate");
});

test("each sample rests already proving its point", () => {
  expect(resultAtRest("costOrEstimate")).toBe(
    "Today&#x27;s estimate: 6,000. Left for Maya is 13,500, against 11,500 at what it cost.",
  );
  expect(resultAtRest("balanceSheet")).toBe(
    "Here Maya puts in 8,000, not 6,000. Cash is 4,000; Left for Maya is 8,000. Both sides come to 13,000.",
  );
  expect(resultAtRest("saleSplit")).toBe(
    "Sold for 20,000: the bank gets 5,000, Maya gets 15,000, +9,000 against her 6,000.",
  );
  expect(resultAtRest("twoMachines")).toBe(
    "Breaks down often: a buyer would pay 1,500. Both balance sheets still record the machine at 5,000.",
  );
  expect(resultAtRest("yearStepDown")).toBe(
    "Rent is 8,500. Gross profit did not move. Operating profit is 14,500; net income is 10,500.",
  );
  expect(resultAtRest("cashBridge")).toBe(
    "Net income is 10,500, but cash rose by only 3,500, to 5,500.",
  );
});

test("a move puts the visitor's figure in strong type", () => {
  const sample = samples.find((each) => each.key === "saleSplit");
  if (!sample) throw new Error("saleSplit");
  const moved = renderToStaticMarkup(
    <>{fill(sample.result({ loan: 5_000, price: 3_000 }), true)}</>,
  );
  expect(moved).toBe(
    "Sold for <strong>3,000</strong>: the bank gets 3,000 of the 5,000 it is owed. Maya gets nothing, loses her 6,000, and owes nothing more.",
  );
});

test("the page says the cart is a made-up company and has every sample name", () => {
  const text = textOf(html);
  const madeUp = widgetsPage.lead.match(/a made‑up company/)?.[0];
  expect(madeUp).toBeDefined();
  expect(text).toContain(madeUp);
  for (const { key } of sampleOrder) {
    expect(text).toContain(widgetsPage[key].name);
  }
});

test("every sample is labelled, and the full label is said once", () => {
  const text = textOf(html);
  const rest = widgetsPage.sampleLabel.split(". ").slice(1).join(". ");
  expect(text.split(rest)).toHaveLength(2);
  expect(html.match(/<strong>Sample\.<\/strong>/g)).toHaveLength(7);
});
