import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { shared } from "@/site/content/shared";
import { LinkedScope } from "@/site/kit/linked/LinkedScope";
import { Term } from "@/site/kit/linked/Term";
import { registry } from "@/site/kit/registry";
import { formatControl, formatIn } from "@/site/kit/sums/format";
import { amountsOf, startValues } from "@/site/kit/sums/links";
import { widgetIds } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";

/** The text a reader sees, from static markup. */
function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ");
}

describe.each(widgetIds)("<Widget id=%j />", (id) => {
  const def = registry[id];
  const markup = renderToStaticMarkup(<Widget id={id} />);
  const seen = text(markup);

  test("renders its title, done, in a box of fixed proportions", () => {
    expect(seen).toContain(def.title);
    expect(markup).toContain('data-build="done"');
    expect(markup).toContain(`--aspect-wide:${def.aspect.wide}`);
  });

  test("renders every starting amount", () => {
    for (const amount of amountsOf(def.model(startValues(def)))) {
      const written = formatIn(def.unit, Math.abs(amount.value));
      expect(seen, `${amount.key} ${written}`).toContain(written);
    }
  });

  test("gives every control a labelled native control with its value", () => {
    for (const control of def.controls) {
      expect(seen).toContain(control.label);
      if (control.options) {
        expect(markup.match(/type="radio"/g)).toHaveLength(2);
        continue;
      }
      expect(seen).toContain(formatControl(control, control.start));
      const input = markup.match(
        new RegExp(
          `<input[^>]*aria-valuetext="${formatControl(control, control.start)}"[^>]*>`,
        ),
      )?.[0];
      expect(input).toContain('type="range"');
      expect(input).toContain(`min="${control.min}"`);
      expect(input).toContain(`max="${control.max}"`);
      expect(input).toContain(`step="${control.step}"`);
      expect(input).toContain(`value="${control.start}"`);
    }
  });

  test("keeps one polite live region, empty until something moves", () => {
    expect(markup.match(/aria-live="polite"/g)).toHaveLength(1);
  });
});

describe("placing a Widget", () => {
  test("can say it is a sample", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" sample={true} />,
    );
    expect(text(markup)).toContain(shared.sampleLabel);
    expect(
      text(renderToStaticMarkup(<Widget id="balance-sheet" />)),
    ).not.toContain(shared.sampleLabel);
  });

  test("shows only the controls asked for, and starts where asked", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" controls={["loan"]} start={{ loan: 0 }} />,
    );
    expect(markup.match(/type="range"/g)).toHaveLength(1);
    expect(text(markup)).toContain("Bank loan, spent on the coffee machine");
    expect(text(markup)).not.toContain("Maya's own money");
    expect(markup).toContain('value="0"');
  });

  test("names itself with its title as a heading at the level asked", () => {
    const markup = renderToStaticMarkup(
      <Widget id="sale-split" headingLevel={2} showTitle={false} />,
    );
    expect(markup).toMatch(/<figure[^>]+aria-labelledby="([^"]+)"/);
    expect(markup).toMatch(/<h2 id="[^"]+"[^>]*>Who paid for the cart<\/h2>/);
  });

  test("draws Left for Maya below zero under the floor, and says so", () => {
    const markup = renderToStaticMarkup(
      <Widget id="balance-sheet" start={{ own: 4_000, lost: 5_000 }} />,
    );
    expect(markup).toContain("data-below");
    expect(text(markup)).toContain("−1,000");
    expect(text(markup)).toContain("below zero");
  });
});

describe("Term", () => {
  test("inside a LinkedScope it is a toggle button in its amount's tint", () => {
    const markup = renderToStaticMarkup(
      <LinkedScope>
        <Term k="loan">the bank loan</Term>
        <Widget id="balance-sheet" />
      </LinkedScope>,
    );
    expect(markup).toMatch(
      /<button type="button" class="[^"]*term[^"]*" data-series="owes" aria-pressed="false">the bank loan<\/button>/,
    );
  });

  test("outside a scope it only carries the tint", () => {
    expect(renderToStaticMarkup(<Term k="equity">Left for Maya</Term>)).toMatch(
      /^<span class="[^"]*term[^"]*" data-series="equity">Left for Maya<\/span>$/,
    );
  });

  test("takes the series it is given", () => {
    expect(
      renderToStaticMarkup(
        <Term k="loan" series="cash">
          the loan
        </Term>,
      ),
    ).toContain('data-series="cash"');
  });
});
