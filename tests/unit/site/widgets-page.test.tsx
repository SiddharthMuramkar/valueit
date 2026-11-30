import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import WidgetsPage from "@/app/(site)/widgets/page";
import { shared } from "@/site/content/shared";
import { widgetsPage } from "@/site/content/widgets";
import { registry } from "@/site/kit/registry";
import { startingValues } from "@/site/kit/state";
import { fill } from "@/site/sections/widgets/fill";
import { sampleOrder, samples } from "@/site/sections/widgets/samples";
import { recordingNoteId, sampleNoteId } from "@/site/ui/Tag";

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

/** Every id the markup gives an element, in order. */
function idsOf(markup: string): string[] {
  return [...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
}

/** Every id the markup points at with aria-describedby or aria-labelledby. */
function referencesOf(markup: string): string[] {
  return [
    ...markup.matchAll(/\saria-(?:describedby|labelledby)="([^"]+)"/g),
  ].flatMap((match) => match[1].split(/\s+/));
}

/** The opening tag of the sample section whose id is `anchor`. */
function sectionTag(anchor: string): string {
  const tag = new RegExp(`<section [^>]*id="${anchor}"[^>]*>`).exec(html);
  if (!tag) throw new Error(`no section for ${anchor}`);
  return tag[0];
}

test("the page says the Sample sentence once, in its opening, and every sample points at it", () => {
  const ids = idsOf(html);
  expect(ids.filter((id) => id === sampleNoteId)).toHaveLength(1);
  const note = new RegExp(`<p [^>]*id="${sampleNoteId}"[^>]*>([^<]*)</p>`).exec(
    html,
  );
  expect(note?.[1]).toBe(widgetsPage.runsHere);
  expect(note?.[0]).not.toContain("aria-hidden");
  const firstSample = html.indexOf(sectionTag(sampleOrder[0].anchor));
  expect(html.indexOf(note?.[0] ?? "")).toBeLessThan(firstSample);

  for (const { anchor } of sampleOrder) {
    expect(sectionTag(anchor)).toContain(`aria-describedby="${sampleNoteId}"`);
  }
  // The longer sentence the Home page prints is not said here as well.
  const rest = shared.sampleLabel.split(". ").slice(1).join(". ");
  expect(textOf(html)).not.toContain(rest);
});

/** The text of the element with this id. */
function textById(markup: string, id: string): string {
  const element = new RegExp(`<(\\w+) [^>]*id="${id}"[^>]*>(.*?)</\\1>`).exec(
    markup,
  );
  return element ? textOf(element[2]).trim() : "";
}

/** Each nav on the page, with its name as a screen reader would hear it. */
function navsOf(markup: string) {
  return [...markup.matchAll(/<nav ([^>]*)>(.*?)<\/nav>/g)].map(
    ([, attributes, inner]) => {
      const label = /aria-label="([^"]*)"/.exec(attributes)?.[1];
      const by = /aria-labelledby="([^"]*)"/.exec(attributes)?.[1];
      return {
        name: label ?? (by ? textById(markup, by) : ""),
        attributes,
        inner,
      };
    },
  );
}

test("the opening lists the seven samples as ruled rows, each a link", () => {
  const nav = navsOf(html).find(
    (each) => each.name === widgetsPage.anchorsName,
  );
  if (!nav) throw new Error("no list of the seven samples");
  expect(nav.inner).toMatch(/^.*?<ol class="[^"]*_rows_/);
  const rows = [
    ...nav.inner.matchAll(/<li class="[^"]*_row_[^"]*">(.*?)<\/li>/g),
  ].map((match) => match[1]);
  expect(rows).toHaveLength(7);
  sampleOrder.forEach(({ key, anchor }, index) => {
    const link = /<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/.exec(rows[index]);
    expect(link?.[1]).toBe(`#${anchor}`);
    expect(textOf(link?.[2] ?? "")).toBe(widgetsPage[key].name);
  });
  // It is the opening's, ahead of every sample.
  expect(html.indexOf(nav.inner)).toBeLessThan(
    html.indexOf(sectionTag(sampleOrder[0].anchor)),
  );
});

test("an index bar of the seven samples is a nav with a label of its own, and marks none current until the browser sees one", () => {
  const bars = navsOf(html).filter((each) =>
    each.attributes.includes("data-index-bar"),
  );
  expect(bars).toHaveLength(1);
  const [bar] = bars;
  expect(bar.name).toBe(widgetsPage.h1);
  expect(bar.attributes).not.toContain("data-shown");
  const links = [
    ...bar.inner.matchAll(/<a ([^>]*)href="([^"]*)"([^>]*)>(.*?)<\/a>/g),
  ];
  expect(links.map((link) => link[2])).toEqual(
    sampleOrder.map(({ anchor }) => `#${anchor}`),
  );
  expect(links.map((link) => textOf(link[4]))).toEqual(
    sampleOrder.map(({ key }) => widgetsPage[key].name),
  );
  expect(bar.inner).not.toContain("aria-current");
  // It sits after the opening, ahead of the samples it names.
  expect(html.indexOf(bar.inner)).toBeLessThan(
    html.indexOf(sectionTag(sampleOrder[0].anchor)),
  );
});

/** The markup of the sample section whose id is `anchor`. */
function sectionOf(anchor: string): string {
  const start = html.indexOf(sectionTag(anchor));
  return html.slice(start, html.indexOf("</section>", start));
}

/** The tag's word: the first of the Sample sentence, "Sample". */
const sampleTag = shared.sampleLabel.slice(0, shared.sampleLabel.indexOf("."));

test("each stage carries the tag alone and Reset", () => {
  for (const { anchor } of sampleOrder) {
    const section = sectionOf(anchor);
    const stage = section.slice(section.indexOf("data-stage"));
    const tags = [
      ...stage.matchAll(/<span class="([^"]*)"[^>]*>([^<]*)<\/span>/g),
    ]
      .filter(([, classes]) => /(^|\s)_tag_/.test(classes))
      .map(([, classes, words]) => ({
        dashed: /(^|\s)_dashed_/.test(classes),
        words,
      }));
    expect(tags, anchor).toEqual([{ dashed: true, words: sampleTag }]);
    expect(stage).not.toContain(shared.sampleLabel.split(". ")[1]);
    expect(
      stage.match(
        new RegExp(`<button [^>]*>${widgetsPage.reset}</button>`, "g"),
      ),
      anchor,
    ).toHaveLength(1);
  }
});

test("the line that answers is inside each Widget", () => {
  for (const { anchor } of sampleOrder) {
    const section = sectionOf(anchor);
    const figure = section.slice(
      section.indexOf("<figure"),
      section.indexOf("</figure>"),
    );
    expect(section.match(/role="status"/g), anchor).toHaveLength(1);
    expect(figure, anchor).toContain('role="status"');
  }
});

test("the one recording says the Recording sentence once, under its id", () => {
  const sentence = textById(html, recordingNoteId);
  expect(sentence).toBe(shared.recordingLabel);
  expect(textOf(html).split(textOf(sentence))).toHaveLength(2);
  expect(sectionOf(sampleOrder[6].anchor)).toContain(`id="${recordingNoteId}"`);
});

test("every id the page points at is on the page, once", () => {
  const ids = idsOf(html);
  expect(new Set(ids).size).toBe(ids.length);
  for (const reference of referencesOf(html)) {
    expect(ids).toContain(reference);
  }
});
