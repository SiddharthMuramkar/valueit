// The payment-order split (W1) as it draws: the order, the holes, the words.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { layOut } from "@/site/kit/kinds/split";
import { registry } from "@/site/kit/registry";
import { startValues } from "@/site/kit/sums/links";
import type { SplitPicture } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";

function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ");
}

function at(start: Record<string, number>) {
  return renderToStaticMarkup(<Widget id="sale-split" start={start} />);
}

const def = registry["sale-split"];

function picture(set: Record<string, number>): SplitPicture {
  const drawn = def.model({ ...startValues(def), ...set });
  if (drawn.kind !== "split") throw new Error("not a split");
  return drawn;
}

describe("the payment-order split", () => {
  test("at the start both are paid back exactly", () => {
    const seen = text(at({}));
    expect(seen).toContain("Sold for 11,000");
    expect(seen).toContain("The bank · gets 5,000");
    expect(seen).toContain("Maya · gets 6,000");
    expect(seen).toContain("±0 against the 6,000 she put in");
  });

  test("the bank is drawn and listed first, on the floor", () => {
    const seen = text(at({}));
    expect(seen.indexOf("The bank · gets")).toBeGreaterThan(-1);
    expect(seen.indexOf("The bank · gets")).toBeLessThan(
      seen.indexOf("Maya · gets"),
    );
    const laid = layOut(picture({}), 20_000);
    expect(laid.shares[0].slot.o).toBe(0);
    expect(laid.shares[1].slot.o).toBe(laid.shares[0].slot.v);
  });

  test("at 3,000 the bank gets it all, Maya nothing, and both shortfalls are holes", () => {
    const markup = at({ price: 3_000 });
    const seen = text(markup);
    expect(seen).toContain("gets 3,000");
    expect(seen).toContain("lost 2,000");
    expect(seen).toContain("Maya · gets 0");
    expect(seen).toContain("lost 6,000, and no more");
    expect(seen).toContain(
      "Sold for 3,000. First the bank, 3,000 of the 5,000 it is owed. Then Maya, 0.",
    );
    expect(markup.match(/data-spring="hole:[^"]+"/g)).toHaveLength(2);
  });

  test("a hole is hatched in its claimant's colour, never filled", () => {
    const markup = at({ price: 3_000 });
    const holes = markup.match(
      /<div[^>]*data-spring="hole:[^"]+"[^>]*>.*?<\/div>/g,
    );
    expect(holes).toHaveLength(2);
    const [bank, maya] = holes ?? [];
    expect(bank).toMatch(/data-spring="hole:bank\.gets" data-series="owes"/);
    expect(maya).toMatch(/data-spring="hole:maya\.gets" data-series="equity"/);
    for (const hole of holes ?? []) {
      expect(hole).not.toMatch(/class="[^"]*face/);
    }
  });

  test("at 20,000 Maya's fill passes her slot", () => {
    const seen = text(at({ price: 20_000 }));
    expect(seen).toContain("Maya · gets 15,000");
    expect(seen).toContain("+9,000 against the 6,000 she put in");
    const laid = layOut(picture({ price: 20_000 }), 20_000);
    const maya = laid.shares[1];
    expect(maya.fill.v).toBeGreaterThan(maya.slot.v);
    expect(laid.soldTop).toBe(1);
  });

  test("the drawing is hidden from a screen reader; one sentence tells it", () => {
    const markup = at({});
    expect(markup).toMatch(/class="[^"]*stage[^"]*" aria-hidden="true"/);
    expect(text(markup)).toContain(
      "Sold for 11,000. First the bank, 5,000 of the 5,000 it is owed. Then Maya, 6,000.",
    );
  });

  test("lies flat and holds as a plan when asked", () => {
    const markup = renderToStaticMarkup(
      <Widget
        id="sale-split"
        lay="flat"
        build="plan"
        start={{ price: 8_000 }}
      />,
    );
    expect(markup).toMatch(/data-lay="flat" data-build="plan"/);
  });

  test("as a plan, while a question is open, it hides the shares", () => {
    const markup = renderToStaticMarkup(
      <Widget id="sale-split" build="plan" start={{ price: 8_000 }} />,
    );
    const seen = text(markup);
    expect(seen).toContain("The bank · gets ?");
    expect(seen).toContain("Maya · gets ?");
    expect(seen).not.toContain("gets 3,000");
    expect(seen).toContain(
      "Sold for 8,000. The bank is paid first, up to the 5,000 it is owed; then Maya. Shares hidden until you pick.",
    );
    expect(markup).not.toMatch(/data-spring="(maya|bank)\.gets"/);
  });

  test("as a plan, every slot keeps its name", () => {
    const markup = renderToStaticMarkup(
      <Widget id="sale-split" build="plan" start={{ price: 8_000 }} />,
    );
    const slots = markup.match(
      /<div[^>]*data-spring="slot:[^"]+"[^>]*>.*?<\/div>/g,
    );
    expect(slots).toHaveLength(2);
    for (const slot of slots ?? []) {
      expect(text(slot).trim()).not.toBe("");
    }
  });

  test("first: only the bank's share is drawn; Maya's stays open", () => {
    const markup = renderToStaticMarkup(
      <Widget id="sale-split" build="first" start={{ price: 8_000 }} />,
    );
    const seen = text(markup);
    expect(seen).toContain("The bank · gets 5,000");
    expect(seen).toContain("Maya · gets ?");
    expect(seen).not.toContain("gets 3,000");
    expect(markup).toMatch(/data-spring="bank\.gets"/);
    expect(markup).not.toMatch(/data-spring="maya\.gets"/);
  });

  test("a hole says what was lost, never a bare minus", () => {
    const markup = at({ price: 0 });
    const holes = markup.match(
      /<div[^>]*data-spring="hole:[^"]+"[^>]*>.*?<\/div>/g,
    );
    expect(holes).toHaveLength(2);
    const [bank, maya] = (holes ?? []).map((hole) => text(hole).trim());
    expect(bank).toBe("lost 5,000");
    expect(maya).toBe("lost 6,000, and no more");
  });
});
