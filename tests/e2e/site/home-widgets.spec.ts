import { expect, type Locator, type Page, test } from "@playwright/test";
import { home } from "../../../src/site/content/home";
import { shared } from "../../../src/site/content/shared";
import { lessonWords } from "../../../src/site/lesson/parts/words";
import { sampleNoteId } from "../../../src/site/ui/Tag";
import { settle } from "./visit";

// What the Widgets on the home page must do when a visitor moves them.
// Words come from the page's content modules; figures are Lesson 1's Plan.

/** 12000 → "12,000", as every Widget writes an amount. */
const amount = (n: number) => n.toLocaleString("en-GB");

/** The region of the page under the h2 named `heading`. */
function section(page: Page, heading: string): Locator {
  return page.getByRole("region", { name: heading });
}

/** The hero: its balance sheet, its one range and the line that answers. */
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

/**
 * What a CSS property set to a token comes to on this page: a size, a
 * colour or a length ("24px" for --s5 as a margin).
 */
function tokenAs(
  page: Page,
  property: "fontSize" | "color" | "marginTop",
  name: string,
): Promise<string> {
  return page.evaluate(
    ([property, name]) => {
      const probe = document.createElement("div");
      probe.style[property] = `var(${name})`;
      document.body.append(probe);
      const value = getComputedStyle(probe)[property];
      probe.remove();
      return value;
    },
    [property, name] as const,
  );
}

/** A space token in whole pixels, as the page works it out. */
async function spaceOf(page: Page, name: string): Promise<number> {
  return Math.round(Number.parseFloat(await tokenAs(page, "marginTop", name)));
}

/** Where a part is drawn on the page, in whole pixels. */
type Box = { top: number; bottom: number; left: number; right: number };

/** Where a part is drawn on the page, wherever it is scrolled to. */
function boxOf(locator: Locator): Promise<Box> {
  return locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      top: Math.round(box.top + window.scrollY),
      bottom: Math.round(box.bottom + window.scrollY),
      left: Math.round(box.left + window.scrollX),
      right: Math.round(box.right + window.scrollX),
    };
  });
}

/** Whether two drawn parts cover any of the same ground. */
function overlap(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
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

  test("after the first move, the line that answers names the visitor's amount", async ({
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

  test("the line that answers is the Widget's own last row, under its control and Ledger", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const hero = heroOf(page);
    const answer = hero.widget.getByRole("status");

    await expect(hero.result).toHaveCount(1);
    await expect(answer).toHaveText(
      heroSays(home.hero.result.rest, { total: 11_000, left: 6000 }),
    );
    const [line, slider, row] = await Promise.all([
      answer.boundingBox(),
      hero.loan.boundingBox(),
      hero.leftForMaya.boundingBox(),
    ]);
    if (!line || !slider || !row) throw new Error("the Widget is not drawn");
    expect(line.y).toBeGreaterThanOrEqual(slider.y + slider.height);
    expect(line.y).toBeGreaterThanOrEqual(row.y + row.height);
  });

  test("the stage's Sample tag says its full sentence, the first on Home, to the eye and to a screen reader", async ({
    page,
  }) => {
    await page.goto("/");
    await settle(page);
    const note = section(page, home.hero.headline).locator(`#${sampleNoteId}`);

    await expect(note).toHaveText(shared.sampleLabel);
    await expect(note).toBeVisible();
    expect(
      await note.evaluate((element) => element.closest("[aria-hidden]")),
    ).toBeNull();
    await expect(
      page.getByText(shared.sampleLabel, { exact: true }).first(),
    ).toHaveId(sampleNoteId);
  });

  test.describe("in two columns, 1180 wide", () => {
    test.use({ viewport: { width: 1180, height: 820 } });

    test("the left column holds the h1 at the hero size and the lead, the way in, a hairline and the four facts, level with the stage at the top and ending where its words end", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const region = section(page, home.hero.headline);
      const h1 = region.getByRole("heading", { level: 1 });
      const lead = region.getByText(home.hero.lead);
      const button = region.getByRole("link", { name: home.hero.sampleLink });
      const access = region.getByRole("link", { name: home.hero.accessLink });
      const facts = region.getByRole("list", { name: home.hero.factsName });
      const hairline = facts.locator("xpath=..");
      const stage = region.locator("[data-stage]");

      await expect(h1).toHaveCSS(
        "font-size",
        await tokenAs(page, "fontSize", "--text-hero"),
      );
      await expect(lead).toHaveCSS(
        "font-size",
        await tokenAs(page, "fontSize", "--text-lead"),
      );
      await expect(lead).toHaveCSS(
        "color",
        await tokenAs(page, "color", "--color-ink-quiet"),
      );
      await expect(button).toHaveAttribute("href", "/sample-lesson");
      await expect(button).toHaveCSS(
        "background-color",
        await tokenAs(page, "color", "--color-accent"),
      );
      await expect(access).toHaveAttribute("href", "/access");
      await expect(access).toHaveCSS("text-decoration-line", "underline");
      await expect(hairline).toHaveCSS(
        "border-top",
        `1px solid ${await tokenAs(page, "color", "--color-line")}`,
      );
      await expect(facts.getByRole("listitem")).toHaveText(home.hero.facts);

      // Level with the stage at the top, each part the spec's step under
      // the last, and done long before the stage is: nothing stretches.
      const [s5, s6] = [
        await spaceOf(page, "--s5"),
        await spaceOf(page, "--s6"),
      ];
      const [headingBox, leadBox, wayBox, ruleBox, listBox, stageBox] =
        await Promise.all(
          [h1, lead, button, hairline, facts, stage].map(boxOf),
        );
      expect(headingBox.top).toBe(stageBox.top);
      expect(leadBox.top - headingBox.bottom).toBe(s5);
      expect(wayBox.top - leadBox.bottom).toBe(s6);
      expect(ruleBox.top - wayBox.bottom).toBe(s6);
      expect(listBox.bottom).toBeLessThan(stageBox.bottom);

      const spots = await Promise.all(
        (await facts.getByRole("listitem").all()).map(boxOf),
      );
      expect(new Set(spots.map((spot) => spot.top)).size).toBe(2);
      expect(new Set(spots.map((spot) => spot.left)).size).toBe(2);
      expect(Math.max(...spots.map((spot) => spot.right))).toBeLessThanOrEqual(
        ruleBox.right,
      );
    });

    test("the right holds one stage from the split line to the gutter, with all four corners, and nothing around it clips", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const region = section(page, home.hero.headline);
      const stage = region.locator("[data-stage]");
      await expect(stage).toHaveCount(1);

      const { width, split } = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        split: Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--split",
          ),
        ),
      }));
      const gutter = (await boxOf(region.getByRole("heading", { level: 1 })))
        .left;
      const stageBox = await boxOf(stage);
      expect(stageBox.left).toBe(Math.round(width * split));
      expect(stageBox.right).toBe(width - gutter);
      for (const corner of [
        "border-top-left-radius",
        "border-top-right-radius",
        "border-bottom-right-radius",
        "border-bottom-left-radius",
      ]) {
        await expect(stage).toHaveCSS(corner, "16px");
      }

      const clipped = await stage.evaluate((element) => {
        const found: string[] = [];
        for (let at: Element | null = element; at; at = at.parentElement) {
          const { overflowX, overflowY } = getComputedStyle(at);
          if (overflowX !== "visible" || overflowY !== "visible") {
            found.push(`${at.tagName} ${overflowX} ${overflowY}`);
          }
          if (at === document.body) break;
        }
        return found;
      });
      expect(clipped).toEqual([]);
    });
  });

  for (const { name, viewport } of [
    { name: "1180 wide", viewport: { width: 1180, height: 820 } },
    { name: "390 wide", viewport: { width: 390, height: 844 } },
  ]) {
    test.describe(name, () => {
      test.use({ viewport });

      test(`"${home.hero.instruction}" clears the totals, then fades after the first move and keeps its room`, async ({
        page,
      }) => {
        await page.goto("/");
        await settle(page);
        const hero = heroOf(page);
        const instruction = hero.widget
          .locator("xpath=..")
          .getByText(home.hero.instruction);
        const stage = section(page, home.hero.headline).locator("[data-stage]");

        // The heads over the stacks carry each stack's name and total.
        await expect(instruction).toBeVisible();
        const atRest = await boxOf(instruction);
        const heads = await Promise.all(
          (await hero.widget.locator('[data-spring^="head:"]').all()).map(
            boxOf,
          ),
        );
        expect(heads).toHaveLength(2);
        for (const head of heads) expect(overlap(atRest, head)).toBe(false);

        const [stageBefore, widgetBefore] = await Promise.all([
          boxOf(stage),
          boxOf(hero.widget),
        ]);
        await hero.loan.focus();
        await page.keyboard.press("ArrowRight");
        await expect(hero.loan).toHaveValue("6000");

        await expect(instruction).toHaveCSS("opacity", "0");
        expect(await boxOf(instruction)).toEqual(atRest);
        expect((await boxOf(stage)).top).toBe(stageBefore.top);
        expect((await boxOf(hero.widget)).top).toBe(widgetBefore.top);
      });
    });
  }

  for (const width of [320, 390, 1024, 1180]) {
    test(`at ${width} wide every sentence the line that answers says fits the room it keeps, so nothing under it jumps`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await settle(page);
      const hero = heroOf(page);
      const room = () =>
        hero.result.evaluate((line) =>
          Math.round(line.getBoundingClientRect().height),
        );
      const atRest = await room();

      await hero.loan.focus();
      for (const [key, value] of [
        ["Home", "0"],
        ["ArrowRight", "1000"],
        ["End", "8000"],
        ["ArrowLeft", "7000"],
      ] as const) {
        await page.keyboard.press(key);
        await expect(hero.loan).toHaveValue(value);
        await expect(hero.result).not.toHaveText(
          heroSays(home.hero.result.rest, { total: 11_000, left: 6000 }),
        );
        expect(await room(), `at ${value}`).toBe(atRest);
      }
    });
  }

  test.describe("in one column, 390 wide", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("the way in comes before the stage, and the facts after it", async ({
      page,
    }) => {
      await page.goto("/");
      await settle(page);
      const region = section(page, home.hero.headline);
      const tops = await Promise.all(
        [
          region.getByRole("heading", { level: 1 }),
          region.getByText(home.hero.lead),
          region.getByRole("link", { name: home.hero.sampleLink }),
          region.locator("[data-stage]"),
          region.getByRole("list", { name: home.hero.factsName }),
        ].map(async (part) => (await boxOf(part)).top),
      );
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
    });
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
