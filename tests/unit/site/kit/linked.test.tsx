// Coloured words: a Term is its block in miniature and the word; inside a
// LinkedScope it is a toggle button, pressed state in aria-pressed. And what
// lights what (docs/design-spec.md §7.8): pointing at a block, a Ledger row
// or a control lights the other two, and the words for it.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { type Linked, LinkedContext } from "@/site/kit/linked/context";
import { LinkedScope } from "@/site/kit/linked/LinkedScope";
import { echoOf } from "@/site/kit/linked/pointing";
import { Term } from "@/site/kit/linked/Term";
import { Miniature } from "@/site/kit/parts/Miniature";
import { registry } from "@/site/kit/registry";
import { startValues } from "@/site/kit/sums/links";
import { Widget } from "@/site/kit/Widget";

describe("what pointing at a part of the balance sheet lights", () => {
  const def = registry["balance-sheet"];
  const values = startValues(def);
  const sorted = (keys: ReadonlySet<string>) => [...keys].sort();

  test("the bank loan's block: its Ledger row, its control and the words for it", () => {
    const echo = echoOf(def, values, { from: "block", key: "owes" });
    expect(sorted(echo.rows)).toEqual(["owes"]);
    expect(sorted(echo.controls)).toEqual(["loan"]);
    // The block in hand shows its own hover, not the ring of a lit block.
    expect(sorted(echo.blocks)).toEqual([]);
    expect(sorted(echo.words)).toEqual(["loan", "owes"]);
  });

  test("the coffee machine's block lights every control that moves it", () => {
    const echo = echoOf(def, values, { from: "block", key: "machine" });
    expect(sorted(echo.controls)).toEqual(["loan", "lost"]);
  });

  test("the bank loan's Ledger row: its block, its row and its control, and no word", () => {
    const echo = echoOf(def, values, { from: "row", key: "owes" });
    expect(sorted(echo.blocks)).toEqual(["owes"]);
    expect(sorted(echo.rows)).toEqual(["owes"]);
    expect(sorted(echo.controls)).toEqual(["loan"]);
    expect(sorted(echo.words)).toEqual([]);
  });

  test("the bank loan's control: the blocks and rows it moves, no control and no word", () => {
    // The loan bought the coffee machine, so both move with it.
    const echo = echoOf(def, values, { from: "control", key: "loan" });
    expect(sorted(echo.blocks)).toEqual(["machine", "owes"]);
    expect(sorted(echo.rows)).toEqual(["machine", "owes"]);
    expect(sorted(echo.controls)).toEqual([]);
    expect(sorted(echo.words)).toEqual([]);
  });

  test("a word for a case lights from either case's block", () => {
    const machines = registry["two-machines"];
    const echo = echoOf(machines, startValues(machines), {
      from: "block",
      key: "top.machine",
    });
    expect(echo.words.has("machine")).toBe(true);
    expect(echo.words.has("top.machine")).toBe(true);
  });

  test("nothing pointed at, or a part the picture no longer has, lights nothing", () => {
    for (const echo of [
      echoOf(def, values, null),
      echoOf(def, values, { from: "block", key: "gone" }),
      echoOf(def, values, { from: "control", key: "gone" }),
    ]) {
      expect(echo.blocks.size + echo.rows.size + echo.controls.size).toBe(0);
      expect(echo.words.size).toBe(0);
    }
  });
});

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

  test("lights while a block it names is pointed at in a Widget", () => {
    const scope = (wordsLit: ReadonlySet<string>): Linked => ({
      active: null,
      pressed: null,
      toggle: () => {},
      preview: () => {},
      clear: () => {},
      wordsLit,
      lightWords: () => {},
    });
    const word = (wordsLit: ReadonlySet<string>) =>
      renderToStaticMarkup(
        <LinkedContext value={scope(wordsLit)}>
          <Term k="owes">the bank</Term>
        </LinkedContext>,
      );
    expect(word(new Set(["owes", "loan"]))).toMatch(/<button[^>]*data-lit=/);
    expect(word(new Set(["equity"]))).not.toContain("data-lit");
  });
});

test("the miniature block is decorative", () => {
  expect(renderToStaticMarkup(<Miniature series="machine" />)).toMatch(
    /^<span class="[^"]*" data-series="machine" aria-hidden="true"><\/span>$/,
  );
});
