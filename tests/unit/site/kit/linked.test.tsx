// Coloured words: a Term is its block in miniature and the word; inside a
// LinkedScope it is a toggle button, pressed state in aria-pressed.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LinkedScope } from "@/site/kit/linked/LinkedScope";
import { Term } from "@/site/kit/linked/Term";
import { Miniature } from "@/site/kit/parts/Miniature";
import { Widget } from "@/site/kit/Widget";

describe("Term", () => {
  test("inside a LinkedScope it is a toggle button led by its block", () => {
    const markup = renderToStaticMarkup(
      <LinkedScope>
        <p>
          <Term k="loan">the bank loan</Term>
        </p>
        <Widget id="balance-sheet" />
      </LinkedScope>,
    );
    expect(markup).toMatch(
      /<button type="button" class="[^"]*term[^"]*" data-term="" data-series="owes" aria-pressed="false" tabindex="0">/,
    );
    expect(markup).toMatch(
      /aria-pressed="false" tabindex="0"><span class="[^"]*mini[^"]*" data-series="owes" aria-hidden="true"><\/span>the bank loan<\/button>/,
    );
  });

  test("outside a scope it is the word and its block, no button", () => {
    const markup = renderToStaticMarkup(<Term k="equity">Left for Maya</Term>);
    expect(markup).not.toContain("<button");
    expect(markup).toMatch(
      /^<span class="[^"]*term[^"]*" data-series="equity">.*Left for Maya<\/span>$/,
    );
  });

  test("takes the series it is given, and a tint inside a recording", () => {
    const markup = renderToStaticMarkup(
      <Term k="loan" series="cash" tinted>
        the loan
      </Term>,
    );
    expect(markup).toContain('data-series="cash"');
    expect(markup).toContain("data-tinted");
  });
});

test("the miniature block is decorative", () => {
  expect(renderToStaticMarkup(<Miniature series="machine" />)).toMatch(
    /^<span class="[^"]*" data-series="machine" aria-hidden="true"><\/span>$/,
  );
});
