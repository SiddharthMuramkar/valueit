import { expect, type Locator, test } from "@playwright/test";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { lessonWords } from "../../../src/site/lesson/parts/words";
import { settle } from "./visit";

// What the recorded sample Lesson must do for a visitor using the keyboard.
// Words come from the page's content modules.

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
