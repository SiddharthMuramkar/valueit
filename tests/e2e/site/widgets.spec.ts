import { expect, type Locator, type Page, test } from "@playwright/test";
import { settle } from "./visit";

// Interactions with the Widgets and recorded Lesson on the public pages.

/** The first Widget on the page whose title or controls mention `name`. */
function widgetWith(page: Page, name: string | RegExp): Locator {
  return page.locator("figure[data-widget]").filter({ hasText: name }).first();
}

/** The two totals at the heads of the balance sheet. */
function totals(widget: Locator) {
  return widget.locator('[data-spring^="head:"]');
}

test.describe("home, the balance sheet in the hero", () => {
  test("ArrowRight on the bank loan raises both totals by the step and leaves Left for Maya alone", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = widgetWith(page, "Bank loan");
    const loan = hero.getByRole("slider", { name: "Bank loan" });
    await expect(loan).toHaveValue("5000");
    await expect(hero).toContainText("11,000");

    await loan.focus();
    await page.keyboard.press("ArrowRight");

    await expect(loan).toHaveValue("6000");
    await expect(loan).toHaveAttribute("aria-valuetext", "6,000");
    await expect(
      page.getByRole("status").filter({ hasText: "Both sides" }).first(),
    ).toContainText("to 12,000");
    // Both totals: Owns 12,000 and Owes + what's left 12,000.
    await expect(totals(hero)).toContainText(["12,000", "12,000"]);
    await expect(
      hero
        .getByRole("row", { name: /Left for Maya/ })
        .or(hero.locator("li", { hasText: "Left for Maya" })),
    ).toContainText("6,000");
  });

  test("a mouse drag on the loan block's grip does the same", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1470, height: 840 });
    await page.goto("/");
    await settle(page);
    const hero = widgetWith(page, "Bank loan");
    const loan = hero.getByRole("slider", { name: "Bank loan" });
    const grip = hero.locator("[data-grip]").first();
    const box = await grip.boundingBox();
    if (!box) throw new Error("the grip is not on screen");
    const scale = hero.locator('[data-spring="head:owns"]');
    await expect(scale).toBeVisible();

    // One step is 1,000; the stage's scale is 14,000. Drag up by about one step.
    const stage = await hero.boundingBox();
    if (!stage) throw new Error("the Widget is not on screen");
    const step = (stage.height * 0.6) / 14;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + box.width / 2,
      box.y + box.height / 2 - step * 1.2,
      { steps: 8 },
    );
    await page.mouse.up();

    await expect(loan).not.toHaveValue("5000");
    const value = Number(await loan.inputValue());
    const total = (6000 + value).toLocaleString("en-GB");
    await expect(totals(hero)).toContainText([total, total]);
    await expect(
      page.getByRole("status").filter({ hasText: "Both sides" }).first(),
    ).toContainText(`to ${total}`);
    await expect(hero).toContainText("6,000");
  });

  test.describe("on a phone", () => {
    test.use({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });

    test("a touch drag on the block changes the amount and the page does not scroll sideways", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const hero = widgetWith(page, "Bank loan");
      const loan = hero.getByRole("slider", { name: "Bank loan" });
      const grip = hero.locator("[data-grip]").first();
      const box = await grip.boundingBox();
      if (!box) throw new Error("the grip is not on screen");

      const start = { x: box.x + box.width - 8, y: box.y + box.height / 2 };
      const cdp = await page.context().newCDPSession(page);
      const touch = (
        type: "touchStart" | "touchMove" | "touchEnd",
        x: number,
      ) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: start.y }],
        });
      await touch("touchStart", start.x);
      for (let dx = 8; dx <= 80; dx += 8)
        await touch("touchMove", start.x + dx);
      await touch("touchEnd", start.x + 80);

      await expect(loan).not.toHaveValue("5000");
      const { scrollWidth, clientWidth, scrollX } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        scrollX: window.scrollX,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      expect(scrollX).toBe(0);
    });
  });

  test("after the first move, the line under the Widget names the visitor's amount", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = widgetWith(page, "Bank loan");
    const result = page.locator("main p[role=status]").first();
    await expect(result).toHaveText(
      "Both sides come to 11,000. Left for Maya, the blue block, is 6,000.",
    );

    const loan = hero.getByRole("slider", { name: "Bank loan" });
    await loan.focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");

    await expect(result).toHaveText(
      "Both sides grew by 3,000, to 14,000. Left for Maya, the blue block, did not move.",
    );
    await expect(hero.getByRole("textbox", { name: "Bank loan" })).toHaveValue(
      "8,000",
    );

    await page.keyboard.press("Home");
    await expect(result).toHaveText(
      "Both sides shrank by 5,000, to 6,000. Left for Maya, the blue block, did not move.",
    );
  });
});

test.describe("home, the sale split in One teacher", () => {
  test("Playing the recorded move sets the sale price to 3,000: the bank gets 3,000, Maya nothing", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const section = page.locator("section", {
      has: page.getByRole("heading", {
        name: "Chatbot and Widget, one teacher.",
      }),
    });
    const split = section.locator("figure[data-widget]");
    const price = split.getByRole("slider", { name: /sale price|sells for/i });
    await expect(price).toHaveValue("11000");

    // The visitor moves first, so the badge can name their figure.
    await price.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(price).toHaveValue("10500");

    await section
      .getByRole("button", { name: "Play the Chatbot's move" })
      .click();

    await expect(price).toHaveValue("3000");
    await expect(section).toContainText(
      "Recording: the Chatbot sets the sale price from 10,500 to 3,000.",
    );
    await expect(split).toContainText("Bank gets 3,000.");
    await expect(split).toContainText("Maya gets 0.");
    await expect(split).toContainText("−6,000");
    await expect(section).toContainText(
      "At 3,000, the bank gets all 3,000 and loses 2,000.",
    );
    await expect(
      section.getByRole("button", { name: "Set it back" }),
    ).toBeVisible();
  });
});

test.describe("home, A wrong pick is a step", () => {
  test('a wrong pick shows "Not this one" and its reason and leaves the others pickable; the right one shows "Right"', async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const section = page.locator("section", {
      has: page.getByRole("heading", { name: "A wrong pick is a step." }),
    });
    const answer = (figure: string) =>
      section.getByRole("button", { name: new RegExp(`^\\D*${figure}\\b`) });

    await answer("6,000").click();
    await expect(answer("6,000")).toContainText("Not this one");
    await expect(section).toContainText(
      "Not this one. 6,000 is what Maya put in. What she gets is what is left once the bank is paid.",
    );
    for (const other of ["8,000", "3,000", "0"]) {
      await expect(answer(other)).toBeEnabled();
      await expect(answer(other)).not.toHaveAttribute("aria-disabled", "true");
    }

    await answer("3,000").click();
    await expect(answer("3,000")).toContainText("Right");
    await expect(section).toContainText(
      "Right. The bank takes the 5,000 it is owed first. Maya gets the 3,000 left, half the 6,000 she put in.",
    );
    for (const other of ["8,000", "0"]) {
      await expect(answer(other)).toHaveAttribute("aria-disabled", "true");
    }
  });
});

test.describe("the sample Lesson", () => {
  test('can be stepped to its end by keyboard alone, with "Go on", and ends with "What to keep"', async ({
    page,
  }) => {
    await page.goto("/sample-lesson");
    await settle(page);
    const parts = page.getByRole("tablist", { name: "Parts of the recording" });
    const first = parts.getByRole("tab").first();
    await expect(parts.getByRole("tab")).toHaveCount(8);
    await expect(first).toHaveAttribute("aria-selected", "true");

    // Reach the tablist from the top of the page with Tab alone.
    let guard = 0;
    while (!(await first.evaluate((tab) => tab === document.activeElement))) {
      await page.keyboard.press("Tab");
      guard += 1;
      if (guard > 60) throw new Error("Tab never reached the parts");
    }

    // Parts 1 to 7 by arrow key, checking each is selected as it is reached.
    for (let part = 2; part <= 7; part += 1) {
      await page.keyboard.press("ArrowRight");
      await expect(parts.getByRole("tab").nth(part - 1)).toHaveAttribute(
        "aria-selected",
        "true",
      );
    }

    // Part 7 ends on "Go on": reach it by Tab and press it with Enter.
    const goOn = page.getByRole("button", { name: /^Go on/ });
    guard = 0;
    while (
      !(await goOn.evaluate((button) => button === document.activeElement))
    ) {
      await page.keyboard.press("Tab");
      guard += 1;
      if (guard > 40) throw new Error("Tab never reached Go on");
    }
    await page.keyboard.press("Enter");

    await expect(parts.getByRole("tab").nth(7)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      page.getByRole("heading", { name: "What to keep" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save as Note" }),
    ).toBeVisible();
  });
});
