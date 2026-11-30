import { expect, type Page, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OutcomeTreeApi } from "@/widgets/blocks/outcome-tree/api";
import { OutcomeTreeDrawing } from "@/widgets/blocks/outcome-tree/view";

// OutcomeTree alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is Maya's plan for a station permit, from
// the Statistics for Finance Lesson on decision trees: the town grants it or
// refuses it, then a good year or a bad one, each end net of the 500 fee, and
// the plan's expected value at the root.

const blockOn = (page: Page) => page.locator("#outcome-tree");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const treeOn = (page: Page) => paneOn(page).locator("a2ui-react-outcometree");

const tableOn = (page: Page) =>
  paneOn(page).getByRole("table", {
    name: "Apply, and open if the permit comes",
  });

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const sliderOn = (page: Page, name: string) =>
  paneOn(page).getByRole("spinbutton", { name });

const goodYear = "A good year: commuters flock to the station";
const badYear = "A bad year: a rival opens nearby";

/** The drawn line of a branch, by its name. */
const lineOn = (page: Page, name: string) =>
  treeOn(page).locator('[aria-hidden="true"].grid').filter({ hasText: name });

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#outcome-tree");
  await expect(tableOn(page)).toBeVisible();
});

test("OutcomeTree reads to a screen reader as a table named by the tree: its figure, then each branch by the names along its path, with its chance and its amount, a minus a true minus", async ({
  page,
}) => {
  await expect(tableOn(page)).toMatchAriaSnapshot(`
    - table "Apply, and open if the permit comes":
      - caption: Apply, and open if the permit comes
      - rowgroup:
        - row:
          - cell
          - columnheader "Chance"
          - columnheader "Amount"
      - rowgroup:
        - row:
          - 'rowheader "Plan A: open if granted"'
          - cell
          - cell "1,300"
        - row:
          - rowheader "The town grants the permit"
          - cell "60%"
          - cell "2,500"
        - row:
          - 'rowheader "The town grants the permit, then ${goodYear}"'
          - cell "50%"
          - cell "8,500"
        - row:
          - 'rowheader "The town grants the permit, then ${badYear}"'
          - cell "50%"
          - cell "−3,500"
        - row:
          - rowheader "The town refuses the permit"
          - cell "40%"
          - cell "−500"
  `);

  // The drawing says the same to the eye alone, and the note to everyone.
  await expect(lineOn(page, "Plan A: open if granted")).toBeVisible();
  await expect(
    paneOn(page).getByText(
      "Each end is net of the 500 fee, paid on applying and kept whatever happens.",
    ),
  ).toBeVisible();
});

test("what an end pays is a bar from zero, a loss to the left of it and hatched; the figures at the splits are marks, never bars", async ({
  page,
}) => {
  const zero = await lineOn(page, goodYear)
    .locator("[data-zero]")
    .boundingBox();
  const good = await lineOn(page, goodYear)
    .locator("[data-pays]")
    .boundingBox();
  const bad = await lineOn(page, badYear).locator("[data-pays]").boundingBox();
  if (!zero || !good || !bad) throw new Error("The scale is not drawn");

  expect(Math.abs(good.x - zero.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(bad.x + bad.width - zero.x)).toBeLessThanOrEqual(1);
  // 3,500 below zero is a little under half as far as 8,500 above it.
  expect(bad.width / good.width).toBeCloseTo(3500 / 8500, 1);
  await expect(lineOn(page, badYear).locator("[data-pays]")).toHaveClass(
    /loss-bar/,
  );

  for (const name of ["Plan A: open if granted", "The town grants the permit"])
    await expect(
      lineOn(page, name).first().locator("[data-worth]"),
    ).toHaveCount(1);
  await expect(treeOn(page).locator("[data-pays]")).toHaveCount(3);
});

test("words about a branch light its chance, name, bar and amount; words about its chance light the chance alone; words about the figure light it", async ({
  page,
}) => {
  const lit = treeOn(page).locator("[data-lit]");
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "a loss of 3,500").hover();
  await expect(lit).toHaveText(["50%", badYear, "", "−3,500"]);

  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "a 60% chance of the permit").focus();
  await expect(lit).toHaveText(["60%"]);

  await wordsOn(page, "worth 1,300 today").focus();
  await expect(lit).toHaveText(["Plan A: open if granted", "", "1,300"]);
});

test("words about a branch that splits light its chance, its name, the mark of its figure on the scale and its figure", async ({
  page,
}) => {
  const lit = treeOn(page).locator("[data-lit]");

  await wordsOn(page, "the town grants the permit").focus();

  await expect(lit).toHaveText([
    "60%",
    "The town grants the permit",
    "",
    "2,500",
  ]);
  await expect(
    lineOn(page, "The town grants the permit").first().locator("[data-worth]"),
  ).toHaveAttribute("data-lit", "true");
});

test("moving a chance changes the chances and figures that follow from it, marks those that changed, and our own edge case, a sure permit, keeps the refused branch at a chance of 0", async ({
  page,
}) => {
  await expect(treeOn(page).locator("[data-changed]")).toHaveCount(0);

  await sliderOn(page, "Chance the town grants the permit").fill("100");

  await expect(tableOn(page)).toMatchAriaSnapshot(`
    - table:
      - rowgroup:
        - row:
          - cell
          - columnheader "Chance"
          - columnheader "Amount"
      - rowgroup:
        - row:
          - 'rowheader "Plan A: open if granted"'
          - cell
          - cell "2,500"
        - row:
          - rowheader "The town grants the permit"
          - cell "100%"
          - cell "2,500"
        - row:
          - 'rowheader "The town grants the permit, then ${goodYear}"'
          - cell "50%"
          - cell "8,500"
        - row:
          - 'rowheader "The town grants the permit, then ${badYear}"'
          - cell "50%"
          - cell "−3,500"
        - row:
          - rowheader "The town refuses the permit"
          - cell "0%"
          - cell "−500"
  `);
  await expect(treeOn(page).locator("[data-changed]")).toHaveText([
    "2,500",
    "100%",
    "0%",
  ]);
});

test("a figure that falls below zero, at a split and at the root, is written with its minus and marked on the scale left of zero", async ({
  page,
}) => {
  await sliderOn(page, "Chance of a good year (Maya's guess)").fill("0");

  await expect(lineOn(page, "Plan A: open if granted")).toContainText("−2,300");
  await expect(
    lineOn(page, "The town grants the permit").first(),
  ).toContainText("−3,500");
  const line = lineOn(page, "The town grants the permit").first();
  const zero = await line.locator("[data-zero]").boundingBox();
  const mark = await line.locator("[data-worth]").boundingBox();
  if (!zero || !mark) throw new Error("The scale is not drawn");
  expect(mark.x + mark.width / 2).toBeLessThan(zero.x);
});

/**
 * Marks the tree each time a figure in it starts to fade, so a test can tell
 * a fade from a figure that dims at once.
 */
const markFades = (page: Page) =>
  treeOn(page)
    .locator(":scope > div")
    .evaluate((tree) =>
      tree.addEventListener("transitionrun", (event) => {
        if (!(event instanceof TransitionEvent)) return;
        if (event.propertyName !== "opacity") return;
        tree.dataset.fades = String(Number(tree.dataset.fades ?? 0) + 1);
      }),
    );

const fadedOn = (page: Page) =>
  lineOn(page, goodYear).locator("[data-amount]").last();

test("words about a branch dim the others with a short fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markFades(page);

  await wordsOn(page, "a loss of 3,500").hover();

  await expect(treeOn(page).locator(":scope > div")).toHaveAttribute(
    "data-fades",
    /^[1-9]/,
  );
  await expect(fadedOn(page)).toHaveCSS("opacity", "0.4");
});

test("with reduced motion, words about a branch dim the others at once, with no fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markFades(page);

  await wordsOn(page, "a loss of 3,500").hover();

  await expect(fadedOn(page)).toHaveCSS("opacity", "0.4");
  await expect(treeOn(page).locator(":scope > div")).not.toHaveAttribute(
    "data-fades",
  );
});

/**
 * How far the pane's content reaches past it, across and down, and the words
 * of any piece of the tree outside it.
 */
const overflowOf = (page: Page) =>
  paneOn(page).evaluate((pane) => {
    const frame = pane.getBoundingClientRect();
    const tree = pane.querySelector("a2ui-react-outcometree > div");
    const outside = [...(tree?.querySelectorAll("*") ?? [])].flatMap(
      (piece) => {
        const at = piece.getBoundingClientRect();
        // The table for screen readers is a pixel, clipped, wherever it is.
        if (piece.closest(".sr-only")) return [];
        return at.left < frame.left - 0.5 || at.right > frame.right + 0.5
          ? [piece.textContent]
          : [];
      },
    );
    return {
      across: pane.scrollWidth - pane.clientWidth,
      down: pane.scrollHeight - pane.clientHeight,
      outside,
    };
  });

test("nothing overflows the pane, at the smallest screen's pane and at a pane 360 pixels wide, and a long name wraps rather than being cut", async ({
  page,
}) => {
  for (const [width, height] of [
    [1366, 650],
    [360, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => paneOn(page).evaluate((pane) => pane.clientWidth))
      .toBeLessThanOrEqual(width);

    expect(await overflowOf(page), `${width} × ${height}`).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });

    const name = lineOn(page, goodYear).getByText(goodYear, { exact: true });
    await expect(name).toBeVisible();
    const cut = await name.evaluate((words) => {
      const line = words.parentElement ?? words;
      return line.scrollWidth > line.clientWidth;
    });
    expect(cut, `${width} × ${height}`).toBe(false);
  }
});

/** A name of sixty characters, beginning with these words. */
const sixty = (words: string) => `${words} `.padEnd(60, "and so on ").trim();

const end = (label: string, chance: number, amount: number) => ({
  label: sixty(label),
  chance,
  amount,
});

/**
 * A drug through its approval phases: six branches three levels deep, each
 * named in sixty characters, under a label and over a note as long, the most
 * such branches the Widget pane holds.
 */
const longNamed = (more: unknown[] = []) =>
  OutcomeTreeApi.schema.parse({
    label: sixty("A drug through its approval phases"),
    shownAs: { decimals: 0, percent: false },
    branches: [
      {
        label: sixty("Phase 1 passes"),
        chance: 70,
        branches: [
          {
            label: sixty("Phase 2 passes"),
            chance: 40,
            branches: [
              end("Approved after phase 3", 60, 5_000_000),
              end("Phase 3 fails", 40, -800_000),
            ],
          },
          end("Phase 2 fails", 60, -300_000),
        ],
      },
      end("Phase 1 fails", 30, -100_000),
      ...more,
    ],
    note: sixty("Each end is"),
  });

test("a tree that fills the pane with names of sixty characters overflows nothing: at a pane 360 pixels wide, at a phone's 390, where its scale first shows and at the smallest screen", async ({
  page,
}) => {
  const tree = longNamed();
  expect(OutcomeTreeApi.check("drug", tree)).toEqual([]);
  expect(OutcomeTreeApi.rows(tree)).toBe(10);
  // A seventh such branch would not fit, so the reply check refuses it.
  expect(
    OutcomeTreeApi.rows(longNamed([end("Phase 1 is never run", 0, 0)])),
  ).toBeGreaterThan(10);

  // The gallery draws only the sample, so the pane is given this tree's
  // drawing in place of the sample's, and nothing beside it.
  const drawing = renderToStaticMarkup(createElement(OutcomeTreeDrawing, tree));
  await paneOn(page).evaluate((pane, drawing) => {
    for (const slider of pane.querySelectorAll("a2ui-react-amountslider"))
      slider.remove();
    const host = pane.querySelector("a2ui-react-outcometree");
    if (host) host.innerHTML = drawing;
  }, drawing);
  await expect(
    paneOn(page).getByRole("table", { name: tree.label }),
  ).toBeAttached();

  for (const [width, height, scale] of [
    [360, 740, false],
    [390, 844, false],
    [550, 740, true],
    [1366, 650, true],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => paneOn(page).evaluate((pane) => pane.clientWidth))
      .toBeLessThanOrEqual(width);

    await expect(
      treeOn(page).locator("[data-zero]").first(),
      `${width} × ${height}`,
    ).toBeVisible({ visible: scale });
    expect(await overflowOf(page), `${width} × ${height}`).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });
  }
});
