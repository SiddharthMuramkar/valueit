import { expect, type Page, test } from "@playwright/test";
import { chrome } from "../../../src/site/content/chrome";
import { home } from "../../../src/site/content/home";
import { routes } from "../../../src/site/content/routes";
import { sampleLesson } from "../../../src/site/content/sample-lesson";
import { settle } from "./visit";

// Serif speaks, sans measures (docs/design-spec.md §4.2), as a visitor's
// browser draws it: what is said is set in Source Serif 4, what is operated
// or measured stays in Inter, and nothing is heavier than 680.

/** A computed font-family whose first choice is the serif, or Inter. */
const serif = /^"?Source Serif 4 Variable"?,/;
const inter = /^"?Inter Variable"?,/;

/**
 * Every element on the page, or its ::before or ::after, drawn heavier than
 * 680. Text no one sees is left out: what is not rendered, and what is clipped
 * to a pixel for screen readers only.
 */
function heavyText(page: Page): Promise<string[]> {
  return page.evaluate((heaviest) => {
    const unseen = (element: Element) => {
      if (!element.checkVisibility({ visibilityProperty: true })) return true;
      for (let at: Element | null = element; at; at = at.parentElement) {
        const box = at.getBoundingClientRect();
        const style = getComputedStyle(at);
        const clips = style.overflow !== "visible" || style.clipPath !== "none";
        if (clips && (box.width <= 1 || box.height <= 1)) return true;
      }
      return false;
    };
    const found: string[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        if (pseudo && /^(?:none|normal)$/.test(style.content)) continue;
        if (Number(style.fontWeight) <= heaviest || unseen(element)) continue;
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
        found.push(
          `<${element.localName}>${pseudo ?? ""} at ${style.fontWeight}: "${text.slice(0, 48)}"`,
        );
      }
    }
    return found;
  }, 680);
}

for (const route of routes) {
  test(`nothing on ${route.path} is drawn heavier than 680, at 1180 and at 390`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.goto(route.path);
    await settle(page);
    expect(await heavyText(page)).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    expect(await heavyText(page)).toEqual([]);
  });
}

test("headings and running text are set in the serif; the page and its controls stay in Inter", async ({
  page,
}) => {
  await page.goto("/");
  await settle(page);

  await expect(page.locator("body")).toHaveCSS("font-family", inter);
  await expect(
    page.getByRole("heading", { level: 1, name: home.hero.headline }),
  ).toHaveCSS("font-family", serif);
  await expect(
    page.getByRole("heading", { level: 2, name: home.teacher.h2 }),
  ).toHaveCSS("font-family", serif);
  await expect(page.getByText(home.teacher.para)).toHaveCSS(
    "font-family",
    serif,
  );
  await expect(
    page
      .getByRole("banner")
      .getByRole("link", { name: chrome.wordmark, exact: true }),
  ).toHaveCSS("font-family", inter);
});

test("the Chatbot's words are set in the serif, and the Student's stay in Inter", async ({
  page,
}) => {
  await page.goto("/sample-lesson");
  await settle(page);

  const opening = sampleLesson.script.one.chatbot.split(". ")[0];
  await expect(page.getByText(opening)).toHaveCSS("font-family", serif);

  // The Student speaks in part 3.
  const next = page.getByRole("button", {
    name: sampleLesson.controls.next,
    exact: true,
  });
  await next.click();
  await next.click();
  await expect(page.getByText(sampleLesson.script.three.student)).toHaveCSS(
    "font-family",
    inter,
  );
});

test("the serif arrives through the stylesheet and is drawn", async ({
  page,
}) => {
  await page.goto("/");
  await settle(page);

  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.status === "loaded")
      .map((face) => face.family.replaceAll('"', ""));
  });
  expect(loaded).toContain("Source Serif 4 Variable");
});

// The live Lesson and the signed-in pages lay out from the page's own text
// size, so it stays as it was; inside the site's frame, running text in Inter
// takes Ledger's body size, 16px at a 390px window to 17px at 1440px.
test("the page keeps its text size, and the site's frame sets Ledger's body size", async ({
  page,
}) => {
  const sizes = async () =>
    page.evaluate(() =>
      ["html", "body", "main"].map((selector) => {
        const element = document.querySelector(selector);
        return element
          ? Number.parseFloat(getComputedStyle(element).fontSize)
          : 0;
      }),
    );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");
  await settle(page);
  const [rootAt390, bodyAt390, frameAt390] = await sizes();
  expect(rootAt390).toBe(16);
  expect(bodyAt390).toBeCloseTo(16.5, 1);
  expect(frameAt390).toBeCloseTo(16, 1);

  await page.setViewportSize({ width: 1180, height: 820 });
  await settle(page);
  const [rootAt1180, bodyAt1180, frameAt1180] = await sizes();
  expect(rootAt1180).toBe(16);
  expect(bodyAt1180).toBeCloseTo(16.88, 1);
  expect(frameAt1180).toBeCloseTo(16.75, 1);
});
