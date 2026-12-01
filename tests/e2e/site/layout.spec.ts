import { expect, type Locator, type Page, test } from "@playwright/test";
import { access } from "../../../src/site/content/access";
import { widgetsPage } from "../../../src/site/content/widgets";
import { palette } from "../../../src/site/seo/palette";
import { settle } from "./visit";

// Stages, the frame, steps, ruled rows and the space between sections as the
// Ledger spec draws them (docs/design-spec.md §4.3, §6.7, §6.8), measured in
// the browser on the pages that use them today: at a laptop's width and a
// phone's, and the colours on a light device and a dark one.

/** A palette hex as the browser reports a computed colour. */
function computed(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) =>
    Number.parseInt(hex.slice(at, at + 2), 16),
  );
  return `rgb(${r}, ${g}, ${b})`;
}

type Side = "top" | "right" | "bottom" | "left";

/** Each side's edge as the browser draws it: "1px solid rgb(…)", or "0px none …". */
function edges(box: Locator): Promise<Record<Side, string>> {
  return box.evaluate((element) => {
    const style = getComputedStyle(element);
    const edge = (side: string) =>
      [
        style.getPropertyValue(`border-${side}-width`),
        style.getPropertyValue(`border-${side}-style`),
        style.getPropertyValue(`border-${side}-color`),
      ].join(" ");
    return {
      top: edge("top"),
      right: edge("right"),
      bottom: edge("bottom"),
      left: edge("left"),
    };
  });
}

/** How opaque each colour of a box's shadow is, in order; none for no shadow. */
function shadowOpacities(box: Locator): Promise<number[]> {
  return box.evaluate((element) =>
    [...getComputedStyle(element).boxShadow.matchAll(/rgba?\(([^)]*)\)/g)].map(
      (colour) => {
        const parts = colour[1].split(/[\s,/]+/).filter(Boolean);
        return parts.length > 3 ? Number(parts[3]) : 1;
      },
    ),
  );
}

const laptop = { width: 1180, height: 820 };
const phone = { width: 390, height: 844 };

/** The first sample's stage on /widgets: a stage with a title of its own. */
async function sampleStage(page: Page): Promise<Locator> {
  await page.goto("/widgets");
  await settle(page);
  return page.locator("#cost-or-estimate [data-stage]").first();
}

/** The raised pane of the frame on Home, where the Chatbot and Widget teach together. */
async function framePane(page: Page): Promise<Locator> {
  await page.goto("/");
  await settle(page);
  return page.locator("#one-teacher [data-stage]").first();
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`on a ${scheme} device`, () => {
    test.use({ colorScheme: scheme, viewport: laptop });

    test("a stage is raised, with a 1px line all round", async ({ page }) => {
      const stage = await sampleStage(page);
      await expect(stage).toHaveCSS(
        "background-color",
        computed(palette[scheme].raised),
      );
      const line = `1px solid ${computed(palette[scheme].line)}`;
      expect(await edges(stage)).toEqual({
        top: line,
        right: line,
        bottom: line,
        left: line,
      });
    });

    test(
      scheme === "light"
        ? "a stage casts the stage shadow on Paper"
        : "a stage casts no shadow on Slate",
      async ({ page }) => {
        const opacities = await shadowOpacities(await sampleStage(page));
        if (scheme === "light") expect(opacities).toEqual([0.04, 0.14]);
        else expect(opacities.every((opacity) => opacity === 0)).toBe(true);
      },
    );

    test("the frame's raised pane has a 1px line between it and the words", async ({
      page,
    }) => {
      const pane = await framePane(page);
      await expect(pane).toHaveCSS(
        "background-color",
        computed(palette[scheme].raised),
      );
      expect((await edges(pane)).left).toBe(
        `1px solid ${computed(palette[scheme].line)}`,
      );
    });
  });
}

test.describe("in two columns, 1180 wide", () => {
  test.use({ viewport: laptop });

  test("sections stand 6rem apart", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("#one-teacher");
    await expect(section).toHaveCSS("padding-top", "48px");
    await expect(section).toHaveCSS("padding-bottom", "48px");
  });

  test("a stage has radius 16 and padding 24", async ({ page }) => {
    const stage = await sampleStage(page);
    await expect(stage).toHaveCSS("border-top-left-radius", "16px");
    await expect(stage).toHaveCSS("border-bottom-right-radius", "16px");
    await expect(stage).toHaveCSS("padding-top", "24px");
    await expect(stage).toHaveCSS("padding-left", "24px");
  });

  test("a stage's title is Inter at 17px and 640, in ink", async ({ page }) => {
    const stage = await sampleStage(page);
    const title = stage
      .getByText(widgetsPage.costOrEstimate.title, { exact: true })
      .first();
    await expect(title).toHaveCSS("font-size", "17px");
    await expect(title).toHaveCSS("font-weight", "640");
    await expect(title).toHaveCSS("font-family", /^"?Inter Variable"?,/);
    await expect(title).toHaveCSS("color", computed(palette.light.ink));
  });

  test("the frame keeps one outer line, and its line between panes runs down the split line", async ({
    page,
  }) => {
    const pane = await framePane(page);
    const frame = pane.locator("xpath=..");
    await expect(frame).toHaveCSS("outline-style", "solid");
    await expect(frame).toHaveCSS("outline-width", "1px");
    await expect(frame).toHaveCSS("border-top-left-radius", "16px");
    const sides = await edges(pane);
    expect(sides.left).toBe(`1px solid ${computed(palette.light.line)}`);
    expect(sides.top).toMatch(/^0px /);
  });

  test("steps carry numerals of 20px at 640 in quiet ink, in a 2.5rem column", async ({
    page,
  }) => {
    await page.goto("/access");
    const step = page
      .getByRole("list", { name: access.h1 })
      .locator("li")
      .first();
    const numeral = step.locator(":scope > span");
    await expect(numeral).toHaveText("1");
    await expect(numeral).toHaveCSS("font-size", "20px");
    await expect(numeral).toHaveCSS("font-weight", "640");
    await expect(numeral).toHaveCSS("font-family", /^"?Inter Variable"?,/);
    await expect(numeral).toHaveCSS("color", computed(palette.light.inkQuiet));
    const columns = await step.evaluate(
      (element) => getComputedStyle(element).gridTemplateColumns,
    );
    expect(columns.split(" ")[0]).toBe("40px");
  });

  test("ruled rows set each figure in ink at 640, on the right", async ({
    page,
  }) => {
    await page.goto("/");
    const row = page.locator('dl[aria-labelledby="wait-title"] > div').first();
    const figure = row.locator("dd");
    await expect(figure).toHaveCSS("font-weight", "640");
    await expect(figure).toHaveCSS("color", computed(palette.light.ink));
    const [rowBox, figureBox] = await Promise.all([
      row.boundingBox(),
      figure.boundingBox(),
    ]);
    expect(Math.round((figureBox?.x ?? 0) + (figureBox?.width ?? 0))).toBe(
      Math.round((rowBox?.x ?? 0) + (rowBox?.width ?? 0)),
    );
  });
});

test.describe("in one column, 390 wide", () => {
  test.use({ viewport: phone });

  test("sections stand 3rem apart", async ({ page }) => {
    await page.goto("/");
    const section = page.locator("#one-teacher");
    await expect(section).toHaveCSS("padding-top", "24px");
    await expect(section).toHaveCSS("padding-bottom", "24px");
  });

  test("a stage has radius 12 and padding 16", async ({ page }) => {
    const stage = await sampleStage(page);
    await expect(stage).toHaveCSS("border-top-left-radius", "12px");
    await expect(stage).toHaveCSS("padding-top", "16px");
    await expect(stage).toHaveCSS("padding-left", "16px");
  });

  test("the frame's line between panes runs across, under the raised pane, which Home's frame shows first", async ({
    page,
  }) => {
    const sides = await edges(await framePane(page));
    expect(sides.bottom).toBe(`1px solid ${computed(palette.light.line)}`);
    expect(sides.top).toMatch(/^0px /);
    expect(sides.left).toMatch(/^0px /);
  });
});
