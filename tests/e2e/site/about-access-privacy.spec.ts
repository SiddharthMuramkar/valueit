import { expect, type Locator, type Page, test } from "@playwright/test";
import { about } from "../../../src/site/content/about";
import { access } from "../../../src/site/content/access";
import { privacy } from "../../../src/site/content/privacy";
import { shared } from "../../../src/site/content/shared";
import { accessButton } from "../../../src/site/content/status";
import { palette } from "../../../src/site/seo/palette";
import { settle } from "./visit";

// The three quieter pages in Ledger's type and parts (docs/design-spec.md
// §9.5 to §9.7), as a visitor's browser draws them, at a laptop's width and
// a phone's. Sizes are the spec's type scale worked out at each width.

const laptop = { width: 1180, height: 820 };
const phone = { width: 390, height: 844 };

const serif = /^"?Source Serif 4 Variable"?,/;
const inter = /^"?Inter Variable"?,/;

/** A palette hex as the browser reports a computed colour. */
function computed(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
}

/** A colour token as the browser works it out on this page. */
function token(page: Page, name: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);
}

/** A computed font size, in px. */
async function sizeOf(element: Locator): Promise<number> {
  return element.evaluate((node) =>
    Number.parseFloat(getComputedStyle(node).fontSize),
  );
}

/**
 * The size of every piece of text a visitor can see, with the element that
 * holds it: text no one sees (clipped to a pixel for screen readers only)
 * is left out.
 */
function visibleTextSizes(
  page: Page,
): Promise<{ element: string; text: string; size: number }[]> {
  return page.evaluate(() => {
    const found: { element: string; text: string; size: number }[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join("")
        .trim();
      if (!text) continue;
      if (!element.checkVisibility({ visibilityProperty: true })) continue;
      const box = element.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      found.push({
        element: element.localName,
        text: text.slice(0, 40),
        size: Number.parseFloat(getComputedStyle(element).fontSize),
      });
    }
    return found;
  });
}

/** Where an element's top edge sits in the window, in px. */
function topOf(element: Locator): Promise<number> {
  return element.evaluate((node) => node.getBoundingClientRect().top);
}

test.describe("About", () => {
  for (const { width, height, h1, statement } of [
    { ...laptop, h1: 40.53, statement: 26.51 },
    { ...phone, h1: 30, statement: 22 },
  ]) {
    test(`at ${width} wide, the h1 is the page's largest text, at the headline size, with the opening a statement under it`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/about");
      await settle(page);

      const heading = page.getByRole("heading", { level: 1, name: about.h1 });
      await expect(heading).toHaveCSS("font-family", serif);
      expect(await sizeOf(heading)).toBeCloseTo(h1, 1);
      const others = (await visibleTextSizes(page)).filter(
        (found) => found.text !== about.h1.slice(0, 40),
      );
      const largest = others.reduce((a, b) => (b.size > a.size ? b : a));
      expect(
        largest.size,
        `${largest.element}: "${largest.text}"`,
      ).toBeLessThan(h1);

      const opening = page.getByText(about.opening);
      await expect(opening).toHaveCSS("font-family", serif);
      await expect(opening).toHaveCSS("font-weight", "430");
      await expect(opening).toHaveCSS("color", computed(palette.light.ink));
      expect(await sizeOf(opening)).toBeCloseTo(statement, 1);
    });
  }

  test("the body is the serif at the prose size, and the independence paragraph is quiet", async ({
    page,
  }) => {
    await page.setViewportSize(laptop);
    await page.goto("/about");
    await settle(page);

    const body = page.getByText(about.body[0]);
    await expect(body).toHaveCSS("font-family", serif);
    expect(await sizeOf(body)).toBeCloseTo(18.51, 1);

    const independence = page.getByRole("main").getByText(shared.independence);
    await expect(independence).toHaveCSS("font-family", serif);
    await expect(independence).toHaveCSS(
      "color",
      computed(palette.light.inkQuiet),
    );
  });

  test("from a 64rem page the facts stay in view beside the body", async ({
    page,
  }) => {
    await page.setViewportSize(laptop);
    await page.goto("/about");
    await settle(page);

    const facts = page
      .locator("[data-sticky]")
      .filter({ hasText: about.colophon.plansWritten });
    await expect(facts).toHaveAttribute("data-fits", "");
    const start = await topOf(facts);
    await page.evaluate((y) => window.scrollTo(0, y), start + 200);
    // 64px of header, then --s5.
    await expect.poll(() => topOf(facts)).toBeCloseTo(88, 0);
  });

  test("in one column the facts scroll with the page", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto("/about");
    await settle(page);

    const facts = page
      .locator("[data-sticky]")
      .filter({ hasText: about.colophon.plansWritten });
    await expect(facts).toHaveCSS("position", "static");
  });
});

test.describe("Access", () => {
  /** Where an element starts and ends across the window, in px. */
  async function across(element: Locator) {
    const box = await element.boundingBox();
    return { start: box?.x ?? 0, end: (box?.x ?? 0) + (box?.width ?? 0) };
  }

  test("from a 64rem page the opening is on the left, and the steps and the primary button start on the split line", async ({
    page,
  }) => {
    await page.setViewportSize(laptop);
    await page.goto("/access");
    await settle(page);

    const main = page.getByRole("main");
    const heading = main.getByRole("heading", { level: 1, name: access.h1 });
    const steps = main.getByRole("list", { name: access.h1 });
    const button = main.getByRole("link", { name: accessButton.label });
    const [opening, list, ask] = await Promise.all(
      [heading, steps, button].map(across),
    );
    expect(list.start).toBeGreaterThan(opening.end);
    expect(ask.start).toBe(list.start);
    await expect(button).toHaveCSS(
      "background-color",
      computed(palette.light.ink),
    );

    // The opening stays in view beside the questions.
    const column = page.locator("[data-sticky]").filter({
      has: page.getByRole("heading", { level: 1, name: access.h1 }),
    });
    await expect(column).toHaveAttribute("data-fits", "");
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect.poll(() => topOf(column)).toBeCloseTo(88, 0);
  });

  test("each question is Inter at the body size and 640 in ink, and its answer the serif at the prose size in ink", async ({
    page,
  }) => {
    await page.setViewportSize(laptop);
    await page.goto("/access");
    await settle(page);

    for (const item of access.questions) {
      const question = page.getByText(item.question, { exact: true });
      await expect(question).toHaveCSS("font-family", inter);
      await expect(question).toHaveCSS("font-weight", "640");
      await expect(question).toHaveCSS("color", computed(palette.light.ink));
      expect(await sizeOf(question)).toBeCloseTo(16.75, 1);

      const answer = page.getByText(item.answer, { exact: true });
      await expect(answer).toHaveCSS("font-family", serif);
      await expect(answer).toHaveCSS("font-weight", "400");
      await expect(answer).toHaveCSS("color", computed(palette.light.ink));
      expect(await sizeOf(answer)).toBeCloseTo(18.51, 1);
    }
  });

  for (const viewport of [laptop, phone]) {
    test(`at ${viewport.width} wide, a link to a question lands it in view under the header, and lights it`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      // One far down the page, so the jump has to scroll to it.
      const [question] = access.questions.slice(-2);
      await page.goto(`/access#${question.key}`);
      await settle(page);

      const target = page.locator(`dt#${question.key}`);
      await expect(target).toHaveText(question.question);
      await expect(target).toBeInViewport();
      const header = await page.getByRole("banner").boundingBox();
      expect(await topOf(target)).toBeGreaterThanOrEqual(
        (header?.y ?? 0) + (header?.height ?? 0),
      );
      await expect(target).toHaveCSS("animation-name", "target-flash");
    });
  }
});

test.describe("Privacy", () => {
  /** The cells that say only "Not decided yet.", as the content has them. */
  const notDecided = privacy.rows.flatMap((row) =>
    [row.who, row.where, row.long].filter(
      (cell) => cell === privacy.notDecided,
    ),
  );

  /** Each "Not decided yet" in a part of the page, as drawn. */
  function tagsIn(part: Locator): Locator {
    return part.getByText("Not decided yet", { exact: true });
  }

  async function expectDashed(page: Page, tags: Locator) {
    const edge = await token(page, "--color-edge");
    await expect(tags).toHaveCount(notDecided.length);
    for (const tag of await tags.all()) {
      await expect(tag).toHaveCSS("border-top-style", "dashed");
      await expect(tag).toHaveCSS("border-left-style", "dashed");
      await expect(tag).toHaveCSS("border-top-color", edge);
      await expect(tag).toHaveCSS("color", computed(palette.light.inkQuiet));
      await expect(tag).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
  }

  test("in two columns, each Not decided yet in the table is a dashed tag, and the header row stays in view under the site's header", async ({
    page,
  }) => {
    await page.setViewportSize(laptop);
    await page.goto("/privacy");
    await settle(page);

    const table = page.getByRole("table");
    await expectDashed(page, tagsIn(table));

    const head = table.getByRole("columnheader", {
      name: privacy.columns.who,
    });
    const start = await topOf(table);
    await page.evaluate((y) => window.scrollTo(0, y), start + 300);
    // The site's header is 64px tall from a 64rem page.
    await expect.poll(() => topOf(head)).toBeCloseTo(64, 0);
    await expect(table.getByRole("row").nth(1)).not.toBeInViewport();
  });

  test("between 40rem and 64rem the table's header row scrolls with it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto("/privacy");
    await settle(page);

    await expect(
      page.getByRole("columnheader", { name: privacy.columns.who }),
    ).toHaveCSS("position", "static");
  });

  test("on a phone each row is a small block, and each Not decided yet in it a dashed tag", async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto("/privacy");
    await settle(page);

    await expect(page.getByRole("table")).toBeHidden();
    await expectDashed(page, tagsIn(page.getByRole("main").getByRole("list")));
  });

  for (const { width, height, title } of [
    { ...laptop, title: 30.02 },
    { ...phone, title: 24 },
  ]) {
    test(`at ${width} wide, the opening is said in the serif, and Not decided yet as a heading takes the title size`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/privacy");
      await settle(page);

      for (const sentence of [privacy.lead, privacy.aiLine, privacy.webLine]) {
        await expect(page.getByText(sentence)).toHaveCSS("font-family", serif);
      }
      const heading = page.getByRole("heading", {
        level: 2,
        name: privacy.undecided.h2,
      });
      await expect(heading).toHaveCSS("font-family", serif);
      expect(await sizeOf(heading)).toBeCloseTo(title, 1);
    });
  }
});
