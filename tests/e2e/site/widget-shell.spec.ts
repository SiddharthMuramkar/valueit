import { expect, type Locator, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { widgetsPage } from "../../../src/site/content/widgets";
import { words } from "../../../src/site/kit/words";
import { settle } from "./visit";

// The Widget's shell in a browser (docs/design-spec.md §7.5 to §7.8, §7.12):
// controls in the colour of the block they move, what lights what, the line
// that answers, and every way to move an amount. Words come from the
// content modules; figures are Lesson 1's Plan.

/** The hero's balance sheet, with the bank loan as its one movable amount. */
function heroOf(page: Page) {
  const region = page.getByRole("region", { name: home.hero.headline });
  const widget = region.getByRole("figure").first();
  return {
    widget,
    loan: widget.getByRole("slider", { name: "Bank loan" }),
    typed: widget.getByRole("textbox", { name: "Bank loan" }),
    control: widget.locator('[data-control="loan"]'),
    block: widget.locator('[data-spring="owes"]'),
    row: widget.getByRole("listitem").filter({ hasText: "Owes the bank" }),
    result: region.getByRole("status"),
  };
}

/** The sample on /widgets under the h2 named `name`. */
function sampleOn(page: Page, name: string): Locator {
  return page.getByRole("region", { name });
}

const lit = /.*/;

/** The colour an element is drawn in, as the browser works it out. */
function colourOf(locator: Locator, property: "color" | "backgroundColor") {
  return locator.evaluate(
    (element, name) => getComputedStyle(element)[name],
    property,
  );
}

test.describe("a control", () => {
  test("is filled in the colour of the block it moves; the sale price in ink", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    const face = hero.block.locator(":scope > *").first();
    expect(await colourOf(hero.loan, "color")).toBe(
      await colourOf(face, "backgroundColor"),
    );

    const teacher = page.getByRole("region", { name: home.teacher.h2 });
    const price = teacher.getByRole("slider", { name: "Sale price" });
    const ink = await page.evaluate(
      () => getComputedStyle(document.body).color,
    );
    expect(await colourOf(price, "color")).toBe(ink);
  });

  test("a two-way switch fills its chosen half with ink, with no underline", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const sample = sampleOn(page, widgetsPage.costOrEstimate.name);
    const chosen = sample.locator("label:has(input:checked)");
    const other = sample.locator("label:has(input[type=radio]:not(:checked))");
    const ink = await page.evaluate(
      () => getComputedStyle(document.body).color,
    );
    expect(await colourOf(chosen, "backgroundColor")).toBe(ink);
    expect(
      await chosen.evaluate((label) => getComputedStyle(label).boxShadow),
    ).toBe("none");
    expect(await colourOf(other, "color")).toBe(ink);
  });
});

test("a Widget's head names it in Inter at the figure size", async ({
  page,
}) => {
  await page.goto("/");
  await settle(page);
  const teacher = page.getByRole("region", { name: home.teacher.h2 });
  const title = teacher.getByRole("heading", {
    name: words["sale-split"].title,
  });
  const type = await title.evaluate((heading) => {
    const style = getComputedStyle(heading);
    return {
      size: style.fontSize,
      weight: style.fontWeight,
      family: style.fontFamily,
    };
  });
  expect(type).toEqual({
    size: "17px",
    weight: "640",
    family: expect.stringMatching(/^"?Inter/),
  });
});

test("the Ledger is two columns where the blocks stand, one where they lie down", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/");
  await settle(page);
  const hero = heroOf(page);
  const startOf = (name: string) =>
    hero.widget
      .getByRole("listitem")
      .filter({ hasText: name })
      .evaluate((row) => Math.round(row.getBoundingClientRect().left));
  expect(await startOf("Left for Maya")).toBeGreaterThan(await startOf("Cash"));

  // Under 30rem of room the blocks lie down as bars, though both groups
  // would still fit side by side at 29rem.
  await hero.widget.evaluate((figure) => {
    figure.style.inlineSize = "29rem";
  });
  await expect
    .poll(
      async () => (await startOf("Left for Maya")) - (await startOf("Cash")),
    )
    .toBe(0);
});

test.describe("what lights what", () => {
  test("pointing at a block lights its Ledger row and its control", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await expect(hero.row).not.toHaveAttribute("data-lit", lit);

    await hero.block.hover({ force: true });
    await expect(hero.row).toHaveAttribute("data-lit", lit);
    await expect(hero.control).toHaveAttribute("data-lit", lit);

    await page.mouse.move(0, 0);
    await expect(hero.row).not.toHaveAttribute("data-lit", lit);
    await expect(hero.control).not.toHaveAttribute("data-lit", lit);
  });

  test("pointing at a Ledger row lights its block and its control", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await hero.row.hover();
    await expect(hero.block).toHaveAttribute("data-lit", lit);
    await expect(hero.control).toHaveAttribute("data-lit", lit);
    await expect(hero.row).toHaveAttribute("data-lit", lit);
  });

  test("keyboard focus on a control lights its block and its Ledger row", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await hero.typed.focus();
    // From the typed amount: the − stepper, then the range.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(hero.loan).toBeFocused();
    await expect(hero.block).toHaveAttribute("data-lit", lit);
    await expect(hero.row).toHaveAttribute("data-lit", lit);
    // The control in hand wears its focus ring, not the ring of a lit one.
    await expect(hero.control).not.toHaveAttribute("data-lit", lit);

    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(hero.block).not.toHaveAttribute("data-lit", lit);
  });

  test("pointing at a block lights the coloured words for it", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const teacher = page.getByRole("region", { name: home.teacher.h2 });
    const bank = teacher.getByRole("button", {
      name: home.teacher.recorded.bank,
      exact: true,
    });
    await expect(bank).not.toHaveAttribute("data-lit", lit);
    await teacher.locator('[data-spring="bank.owes"]').hover({ force: true });
    await expect(bank).toHaveAttribute("data-lit", lit);
  });

  test("a Ledger row lights its block, not the words for it", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const sample = sampleOn(page, widgetsPage.linked.name);
    const word = sample.getByRole("button", {
      name: "owes the bank",
      exact: true,
    });
    await sample
      .getByRole("listitem")
      .filter({ hasText: "Owes the bank" })
      .hover();
    await expect(sample.locator('[data-spring="owes"]')).toHaveAttribute(
      "data-lit",
      lit,
    );
    await expect(word).not.toHaveAttribute("data-lit", lit);
    await sample.locator('[data-spring="owes"]').hover({ force: true });
    await expect(word).toHaveAttribute("data-lit", lit);
  });

  // One way of lighting for every kind: each sample's block lights the
  // control that moves it, and side by side's Ledger row lights its block.
  for (const { sample, kind, block, control } of [
    {
      sample: widgetsPage.costOrEstimate.name,
      kind: "switch",
      block: "machine",
      control: "estimate",
    },
    {
      sample: widgetsPage.saleSplit.name,
      kind: "split",
      block: "maya.gets",
      control: "price",
    },
    {
      sample: widgetsPage.yearStepDown.name,
      kind: "step-down",
      block: "rent",
      control: "rent",
    },
    {
      sample: widgetsPage.cashBridge.name,
      kind: "bridge",
      block: "operations.net-income",
      control: "sales",
    },
    {
      sample: widgetsPage.balanceSheet.name,
      kind: "stacks",
      block: "cash",
      control: "own",
    },
  ]) {
    test(`on a ${kind} Widget, pointing at a block lights its control`, async ({
      page,
    }) => {
      await page.goto("/widgets");
      await settle(page);
      const region = sampleOn(page, sample);
      const moves = region.locator(`[data-control="${control}"]`);
      await expect(moves).not.toHaveAttribute("data-lit", lit);
      await region.locator(`[data-spring="${block}"]`).hover({ force: true });
      await expect(moves).toHaveAttribute("data-lit", lit);
    });
  }

  test("on a side-by-side Widget, pointing at a Ledger row lights its block", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const region = sampleOn(page, widgetsPage.twoMachines.name);
    await region.getByRole("listitem").filter({ hasText: "Cash" }).hover();
    await expect(region.locator('[data-spring="top.cash"]')).toHaveAttribute(
      "data-lit",
      lit,
    );
  });

  test("on a split Widget, pointing at a share's line in the list beside it lights its block and control", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const region = sampleOn(page, widgetsPage.saleSplit.name);
    const block = region.locator('[data-spring="maya.gets"]');
    await expect(block).not.toHaveAttribute("data-lit", lit);
    await region.locator('[data-spring="end:maya.gets"]').hover();
    await expect(block).toHaveAttribute("data-lit", lit);
    await expect(region.locator('[data-control="price"]')).toHaveAttribute(
      "data-lit",
      lit,
    );
  });

  test("a coloured word, pressed, lights its block, its Ledger row and its control", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const sample = sampleOn(page, widgetsPage.linked.name);
    await sample
      .getByRole("button", { name: "owes the bank", exact: true })
      .click();
    await page.mouse.move(0, 0);
    await expect(sample.locator('[data-spring="owes"]')).toHaveAttribute(
      "data-lit",
      lit,
    );
    await expect(
      sample.getByRole("listitem").filter({ hasText: "Owes the bank" }),
    ).toHaveAttribute("data-lit", lit);
  });
});

test.describe("the line that answers", () => {
  test("its changed amounts take a wash as it changes, and not before", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await expect(hero.result).not.toHaveAttribute("data-changed", lit);

    await hero.loan.focus();
    await page.keyboard.press("ArrowRight");
    const changed = hero.result.locator("strong");
    await expect(changed).toHaveText("1,000");
    await expect(hero.result).toHaveAttribute("data-changed", lit);
    const washes = await changed.evaluate((strong) =>
      strong
        .getAnimations()
        .map((animation) => (animation as CSSAnimation).animationName),
    );
    expect(washes.some((name) => /wash/.test(name))).toBe(true);
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("the words simply change", async ({ page }) => {
      await page.goto("/");
      await settle(page);
      const hero = heroOf(page);
      await hero.loan.focus();
      await page.keyboard.press("ArrowRight");
      const changed = hero.result.locator("strong");
      await expect(changed).toHaveText("1,000");
      expect(
        await changed.evaluate((strong) => strong.getAnimations()),
      ).toEqual([]);
    });
  });
});

test.describe("every way to move an amount", () => {
  test("− and + move one step each", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await hero.widget
      .getByRole("button", { name: "Bank loan, up 1,000" })
      .click();
    await expect(hero.loan).toHaveValue("6000");
    await expect(hero.row).toContainText("6,000");
    await hero.widget
      .getByRole("button", { name: "Bank loan, down 1,000" })
      .click();
    await hero.widget
      .getByRole("button", { name: "Bank loan, down 1,000" })
      .click();
    await expect(hero.loan).toHaveValue("4000");
  });

  test("a typed amount is snapped and kept within its limits on Enter", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await hero.typed.fill("6,300");
    await page.keyboard.press("Enter");
    await expect(hero.loan).toHaveValue("6000");
    await expect(hero.typed).toHaveValue("6,000");

    await hero.typed.fill("99000");
    await page.keyboard.press("Enter");
    await expect(hero.loan).toHaveValue("8000");
    await expect(hero.typed).toHaveValue("8,000");
  });

  test("dragging the range's thumb moves the amount, and lights the block", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await hero.loan.scrollIntoViewIfNeeded();
    const box = await hero.loan.boundingBox();
    if (!box) throw new Error("the range is not on screen");
    // The thumb at 5,000 of 0 to 8,000, then to the far end.
    const thumb = 11 + (box.width - 22) * (5 / 8);
    await page.mouse.move(box.x + thumb, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, {
      steps: 8,
    });
    await expect(hero.block).toHaveAttribute("data-lit", lit);
    await page.mouse.up();
    await expect(hero.loan).toHaveValue("8000");
    await expect(hero.result).toContainText("to 14,000");
  });

  test("Reset returns the Widget to its start and the line to its resting sentence", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const sample = sampleOn(page, widgetsPage.balanceSheet.name);
    const own = sample.getByRole("slider", { name: "Maya's own money" });
    const result = sample.getByRole("status");
    const resting = await result.textContent();
    await expect(own).toHaveValue("8000");

    await own.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(own).toHaveValue("7000");
    await expect(result).not.toHaveText(resting ?? "");

    await sample.getByRole("button", { name: widgetsPage.reset }).click();
    await expect(own).toHaveValue("8000");
    await expect(result).toHaveText(resting ?? "");
  });
});
