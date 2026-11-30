import { expect, type Locator, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { lessonWords } from "../../../src/site/lesson/parts/words";
import { settle } from "./visit";

// What the Widgets on the public pages must do when a visitor moves them.
// Words come from the page's content modules; figures are Lesson 1's Plan.

/** 12000 → "12,000", as every Widget writes an amount. */
const amount = (n: number) => n.toLocaleString("en-GB");

/** The region of the page under the h2 named `heading`. */
function section(page: Page, heading: string): Locator {
  return page.getByRole("region", { name: heading });
}

/** The hero: its balance sheet, its one range and the sentence under it. */
function heroOf(page: Page) {
  const region = section(page, home.hero.headline);
  const widget = region.getByRole("figure").first();
  return {
    widget,
    loan: widget.getByRole("slider", { name: "Bank loan" }),
    totals: (total: number) =>
      widget.getByText(`The two totals are equal: ${amount(total)}.`),
    leftForMaya: widget.getByRole("listitem").filter({
      hasText: "Left for Maya",
    }),
    result: region.getByRole("status"),
  };
}

/** The hero's sentence with its figures filled in. */
function heroSays(template: string, figures: Record<string, number>): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    amount(figures[name]),
  );
}

test.describe("home, the balance sheet in the hero", () => {
  test("ArrowRight on the bank loan raises both totals by the step and leaves Left for Maya alone", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    await expect(hero.loan).toHaveValue("5000");
    await expect(hero.totals(11_000)).toBeVisible();

    await hero.loan.focus();
    await page.keyboard.press("ArrowRight");

    await expect(hero.loan).toHaveValue("6000");
    await expect(hero.loan).toHaveAttribute("aria-valuetext", "6,000");
    await expect(hero.totals(12_000)).toBeVisible();
    await expect(hero.result).toContainText("to 12,000");
    await expect(hero.leftForMaya).toContainText("6,000");
  });

  test("a mouse drag on the loan block's grip does the same", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1470, height: 840 });
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    const grip = hero.widget.locator("[data-grip]").first();
    await grip.scrollIntoViewIfNeeded();
    const box = await grip.boundingBox();
    if (!box) throw new Error("the grip is not on screen");

    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 60, { steps: 8 });
    await page.mouse.up();

    await expect(hero.loan).not.toHaveValue("5000");
    const loan = Number(await hero.loan.inputValue());
    expect(loan).toBeGreaterThan(5000);
    await expect(hero.totals(6000 + loan)).toBeVisible();
    await expect(hero.result).toContainText(`to ${amount(6000 + loan)}`);
    await expect(hero.leftForMaya).toContainText("6,000");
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
      const hero = heroOf(page);
      const grip = hero.widget.locator("[data-grip]").first();
      await grip.scrollIntoViewIfNeeded();
      const box = await grip.boundingBox();
      if (!box) throw new Error("the grip is not on screen");
      const axis = await hero.widget
        .locator("[data-grip]")
        .first()
        .evaluate((element) => {
          for (let at = element.parentElement; at; at = at.parentElement) {
            const value = getComputedStyle(at)
              .getPropertyValue("--drag-axis")
              .trim();
            if (value) return value;
          }
          return "block";
        });

      // Lying down the bar grows to the right; standing, it grows upward.
      const inline = axis === "inline";
      const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const cdp = await page.context().newCDPSession(page);
      const touch = (
        type: "touchStart" | "touchMove" | "touchEnd",
        by: number,
      ) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints:
            type === "touchEnd"
              ? []
              : [
                  inline
                    ? { x: start.x + by, y: start.y }
                    : { x: start.x, y: start.y - by },
                ],
        });
      await touch("touchStart", 0);
      for (let by = 6; by <= 60; by += 6) await touch("touchMove", by);
      await touch("touchEnd", 60);

      await expect(hero.loan).not.toHaveValue("5000");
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
    const hero = heroOf(page);
    const { result } = home.hero;
    await expect(hero.result).toHaveText(
      heroSays(result.rest, { total: 11_000, left: 6000 }),
    );

    await hero.loan.focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight");

    await expect(hero.loan).toHaveValue("8000");
    await expect(hero.result).toHaveText(
      heroSays(result.up, { change: 3000, total: 14_000 }),
    );
    await expect(hero.result.locator("strong")).toHaveText("3,000");

    await page.keyboard.press("Home");
    await expect(hero.result).toHaveText(
      heroSays(result.down, { change: 5000, total: 6000 }),
    );
    await expect(hero.result.locator("strong")).toHaveText("5,000");
  });
});

test.describe("home, the sale split in One teacher", () => {
  test(`"${home.teacher.button}" sets the sale price to 3,000: the bank gets 3,000, Maya nothing`, async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const teacher = section(page, home.teacher.h2);
    const split = teacher.getByRole("figure");
    const price = split.getByRole("slider", { name: "Sale price" });
    await expect(price).toHaveValue("11000");

    // The visitor moves first, so the badge can name their figure.
    await price.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(price).toHaveValue("10500");

    await teacher.getByRole("button", { name: home.teacher.button }).click();

    await expect(price).toHaveValue("3000");
    await expect(teacher).toContainText(
      home.teacher.badge.replace("{from}", "10,500"),
    );
    await expect(split).toContainText("Sold for 3,000.");
    const after = home.teacher.recordedAfter;
    await expect(teacher).toContainText(
      `${after.opening} ${after.bank} ${after.bankRest}`,
    );

    const back = teacher.getByRole("button", { name: home.teacher.buttonBack });
    await expect(back).toBeVisible();
    await back.click();
    await expect(price).toHaveValue("10500");
    await expect(
      teacher.getByRole("button", { name: home.teacher.button }),
    ).toBeVisible();
  });
});

test.describe("home, A wrong pick is a step", () => {
  test(`a wrong pick shows "${lessonWords.notThisOne}" and its reason and leaves the others pickable; the right one shows "${lessonWords.right}"`, async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const wrong = section(page, home.wrong.h2);
    const question = wrong.getByRole("group", { name: /Test intuition/ });
    // Each answer is a button named by its letter and figure; once picked, by
    // its figure and its mark.
    const answer = (figure: string) =>
      question.getByRole("button", {
        name: new RegExp(`^(?:[a-d] )?${figure}(?![\\d,])`, "i"),
      });
    const { answers, explain } = home.wrong;

    await answer(answers.b).click();
    await expect(answer(answers.b)).toContainText(lessonWords.notThisOne);
    await expect(question.getByRole("status")).toHaveText(explain.b);
    for (const other of [answers.a, answers.c, answers.d]) {
      await expect(answer(other)).not.toHaveAttribute("aria-disabled", "true");
    }

    await answer(answers.c).click();
    await expect(answer(answers.c)).toContainText(lessonWords.right);
    await expect(question.getByRole("status")).toHaveText(home.wrong.right);
    for (const other of [answers.a, answers.d]) {
      await expect(answer(other)).toHaveAttribute("aria-disabled", "true");
    }
  });
});

test.describe("the sample Lesson", () => {
  test(`can be stepped to its end by keyboard alone, with "${lessonWords.goOn}", and ends with "${lessonWords.whatToKeep}"`, async ({
    page,
  }) => {
    await page.goto("/sample-lesson");
    await settle(page);
    const parts = page.getByRole("tablist", {
      name: sampleLesson.controls.name,
    });
    const tab = (n: number) => parts.getByRole("tab").nth(n - 1);
    await expect(parts.getByRole("tab")).toHaveCount(8);
    await expect(tab(1)).toHaveAttribute("aria-selected", "true");

    /** Presses Tab (or Shift+Tab) until `target` has focus. */
    async function tabTo(target: Locator, most: number, key = "Tab") {
      for (let pressed = 0; pressed < most; pressed += 1) {
        if (await target.evaluate((node) => node === document.activeElement))
          return;
        await page.keyboard.press(key);
      }
      throw new Error("Tab never reached it");
    }

    // Reach the parts from the top of the page with Tab alone.
    await tabTo(tab(1), 60);

    // Parts 2 to 7 by arrow key, each selected as it is reached.
    for (let part = 2; part <= 7; part += 1) {
      await page.keyboard.press("ArrowRight");
      await expect(tab(part)).toHaveAttribute("aria-selected", "true");
      await expect(tab(part)).toBeFocused();
    }

    // Part 7 ends on "Go on", on the screen above the parts: reach it by
    // Shift+Tab and press it with Enter.
    const goOn = page.getByRole("button", {
      name: new RegExp(`^${lessonWords.goOn}`),
    });
    await expect(goOn).toBeVisible();
    await tabTo(goOn, 80, "Shift+Tab");
    await page.keyboard.press("Enter");

    await expect(tab(8)).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByRole("heading", { name: lessonWords.whatToKeep }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: lessonWords.saveNote }),
    ).toBeVisible();
  });
});
