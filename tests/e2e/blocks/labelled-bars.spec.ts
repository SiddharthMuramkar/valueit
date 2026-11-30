import { expect, type Locator, type Page, test } from "@playwright/test";
import { besideName, longName } from "@/widgets/blocks/labelled-bars/sample";

// LabelledBars alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is Statistics for Finance Lesson 9's
// twelve lottery draws against Maya's weekly sales: correlations below zero,
// one at zero and one a sliver, two lines at a pass mark the Student moves,
// the draws searched so far marked out, and one long name, with a second
// figure whose name is long too.

const blockOn = (page: Page) => page.locator("#labelled-bars");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const title = "Correlation of each draw's last digit with Maya's weekly sales";

const tableOn = (page: Page) =>
  paneOn(page).getByRole("table", { name: title });

/** The drawing, which only the eye reads. */
const chartOn = (page: Page) =>
  paneOn(page).locator("a2ui-react-labelledbars [aria-hidden='true'].grid");

/** A bar's row in the drawing, by its place, counted from 1. */
const rowOn = (page: Page, place: number) =>
  chartOn(page).locator(`[data-place="${place}"]`);

const barOn = (page: Page, place: number) =>
  rowOn(page, place).locator("[data-bar]");

/** A row's bar track, the column its bar is drawn in. */
const trackOn = (page: Page, place: number) =>
  rowOn(page, place).locator(":scope > span").nth(1);

const besideOn = (page: Page) => rowOn(page, 8).locator("[data-beside]");

const lineOn = (page: Page, label: string) =>
  chartOn(page).locator(`[data-line="${label}"]`);

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const searchedOn = (page: Page) =>
  paneOn(page).getByRole("spinbutton", { name: "Draws searched" });

const passMarkOn = (page: Page) =>
  paneOn(page).getByRole("spinbutton", { name: "Pass mark at" });

const boxOf = async (piece: Locator) => {
  const box = await piece.boundingBox();
  if (!box) throw new Error("The piece is not drawn.");
  return box;
};

/** Where a line stands across the chart: the middle of its width. */
const middleOf = (box: { x: number; width: number }) => box.x + box.width / 2;

/** How much of its track a bar takes. */
const shareOf = async (page: Page, place: number) =>
  (await boxOf(barOn(page, place))).width /
  (await boxOf(trackOn(page, place))).width;

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#labelled-bars");
  await expect(tableOn(page)).toBeAttached();
});

test("LabelledBars gives a screen reader its figures as a table named by its title: each bar's name heads its row, a minus is a true minus, a second figure has a column, the run says which bars are in it, and the lines follow the bars", async ({
  page,
}) => {
  await expect(tableOn(page)).toMatchAriaSnapshot(`
    - table "${title}":
      - caption: ${title}
      - rowgroup:
        - row:
          - cell
          - columnheader "Figure"
          - columnheader "Beside it"
          - columnheader "Searched"
      - rowgroup:
        - row "Draw 1 −0.06 yes"
        - row "Draw 2 0.21 no"
        - row "Draw 3 0.00 no"
        - row "Draw 4 −0.15 no"
        - row "Draw 5 0.12 no"
        - row "Draw 6 0.01 no"
        - row "Draw 7 −0.39 no"
        - 'row "${longName} −0.76 ${besideName} 1.1% no"'
        - row "Draw 9 −0.18 no"
        - row "Draw 10 0.55 no"
        - row "Draw 11 −0.12 no"
        - row "Draw 12 −0.14 no"
      - rowgroup:
        - 'row "Line: Pass mark 0.63"'
        - 'row "Line: Pass mark, below zero −0.63"'
  `);

  // The drawing says the same to the eye alone.
  await expect(chartOn(page)).toHaveAttribute("aria-hidden", "true");
});

test("bars below zero run left from a zero line inside the scale and bars above it run right; a bar at zero has no length and a tiny one is still a sliver", async ({
  page,
}) => {
  const zero = middleOf(await boxOf(chartOn(page).locator("[data-zero]")));
  const below = await boxOf(barOn(page, 8));
  const shortBelow = await boxOf(barOn(page, 1));
  const above = await boxOf(barOn(page, 10));
  const track = await boxOf(trackOn(page, 10));

  // On a scale of −0.8 to 0.8, zero is halfway along.
  expect(zero - track.x).toBeCloseTo(track.width / 2, 0);
  // Each bar below zero ends at zero, however short.
  expect(below.x + below.width).toBeCloseTo(zero, 0);
  expect(shortBelow.x + shortBelow.width).toBeCloseTo(zero, 0);
  expect(above.x).toBeCloseTo(zero, 0);
  expect(below.width / above.width).toBeCloseTo(0.76 / 0.55, 1);

  expect((await boxOf(barOn(page, 3))).width).toBe(0);
  const sliver = await boxOf(barOn(page, 6));
  expect(sliver.width).toBeGreaterThanOrEqual(2);
  expect(sliver.x).toBeCloseTo(zero, 0);
});

test("the two lines cross every bar, either side of zero, each drawn as the key draws it", async ({
  page,
}) => {
  const zero = middleOf(await boxOf(chartOn(page).locator("[data-zero]")));
  const passes = await boxOf(lineOn(page, "Pass mark"));
  const passesBelow = await boxOf(lineOn(page, "Pass mark, below zero"));
  const first = await boxOf(rowOn(page, 1));
  const last = await boxOf(rowOn(page, 12));

  expect(middleOf(passes) - zero).toBeCloseTo(zero - middleOf(passesBelow), 0);
  expect(middleOf(passes)).toBeGreaterThan(zero);
  for (const line of [passes, passesBelow]) {
    expect(line.y).toBeLessThanOrEqual(first.y + 0.5);
    expect(line.y + line.height).toBeGreaterThanOrEqual(
      last.y + last.height - 0.5,
    );
  }
  // Dashed then dotted, in the chart and in the key alike.
  const drawn = (piece: Locator) =>
    piece.evaluate((line) => getComputedStyle(line).backgroundImage);
  const key = paneOn(page).locator("a2ui-react-labelledbars p").nth(1);
  const keyed = key.locator("span > span[style]");
  expect(await drawn(lineOn(page, "Pass mark"))).toBe(
    await drawn(keyed.nth(0)),
  );
  expect(await drawn(lineOn(page, "Pass mark, below zero"))).toBe(
    await drawn(keyed.nth(1)),
  );
  expect(await drawn(keyed.nth(0))).not.toBe(await drawn(keyed.nth(1)));
});

test("moving the slider moves the marked run while it is on screen: the draws searched are solid and the rest hollow, and the table says which are in it", async ({
  page,
}) => {
  const marked = chartOn(page).locator("[data-marked]");
  await expect(marked).toHaveCount(1);
  await expect(rowOn(page, 1)).toHaveAttribute("data-marked", "true");
  await expect(chartOn(page).locator("[data-hollow]")).toHaveCount(11);

  await searchedOn(page).fill("8");

  await expect(marked).toHaveCount(8);
  await expect(rowOn(page, 8)).toHaveAttribute("data-marked", "true");
  await expect(rowOn(page, 9)).not.toHaveAttribute("data-marked");
  await expect(chartOn(page).locator("[data-hollow]")).toHaveCount(4);
  await expect(
    tableOn(page).getByRole("row", {
      name: `${longName} −0.76 ${besideName} 1.1% yes`,
    }),
  ).toBeAttached();
  await expect(
    tableOn(page).getByRole("row", { name: "Draw 9 −0.18 no" }),
  ).toBeAttached();
});

test("taking the pass mark past the scale's end while it is on screen stretches the scale: both lines stay on the chart, at its ends, and every bar shrinks to fit", async ({
  page,
}) => {
  const zero = () => boxOf(chartOn(page).locator("[data-zero]")).then(middleOf);
  const track = await boxOf(trackOn(page, 1));
  const before = await shareOf(page, 10);
  expect(before).toBeCloseTo(0.55 / 1.6, 2);

  await passMarkOn(page).fill("0.95");

  await expect(
    tableOn(page).getByRole("row", { name: "Line: Pass mark 0.95" }),
  ).toBeAttached();
  // On a scale stretched to −0.95 and 0.95, the bars glide to their new
  // lengths, and the lines stand at the chart's two ends.
  await expect.poll(() => shareOf(page, 10)).toBeCloseTo(0.55 / 1.9, 2);
  await expect
    .poll(async () => middleOf(await boxOf(lineOn(page, "Pass mark"))))
    .toBeCloseTo(track.x + track.width, 0);
  await expect
    .poll(async () =>
      middleOf(await boxOf(lineOn(page, "Pass mark, below zero"))),
    )
    .toBeCloseTo(track.x, 0);
  expect((await zero()) - track.x).toBeCloseTo(track.width / 2, 0);
  const below = await boxOf(barOn(page, 8));
  expect(below.x + below.width).toBeCloseTo(await zero(), 0);

  // Brought back inside the scale, the scale is the one the model gave.
  await passMarkOn(page).fill("0.5");
  await expect.poll(() => shareOf(page, 10)).toBeCloseTo(0.55 / 1.6, 2);
});

test("words about a bar light its name, the bar, its figure and its second figure; words about the second figure light it alone; words about a line light it and its key; words about the mark light every bar in the run", async ({
  page,
}) => {
  const lit = paneOn(page).locator("a2ui-react-labelledbars [data-lit]");
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "the eighth").hover();
  await expect(rowOn(page, 8).locator("[data-lit]")).toHaveCount(4);
  await expect(lit).toHaveCount(4);
  await expect(rowOn(page, 8).locator("[data-lit]").first()).toHaveText(
    longName,
  );
  await expect(besideOn(page)).toHaveAttribute("data-lit", "true");

  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "its chance by luck").focus();
  await expect(lit).toHaveCount(1);
  await expect(lit).toHaveText(`${besideName} 1.1%`);
  await expect(besideOn(page)).toHaveAttribute("data-lit", "true");

  await wordsOn(page, "the mark below zero").focus();
  await expect(lit).toHaveCount(2);
  await expect(lineOn(page, "Pass mark, below zero")).toHaveAttribute(
    "data-lit",
    "true",
  );
  // The key, which names the line and writes its figure.
  await expect(lit.first()).toHaveText("Pass mark, below zero−0.63");

  await searchedOn(page).fill("2");
  await wordsOn(page, "The draws searched").focus();
  // The key's name, and the name, bar and figure of each of the two draws.
  await expect(lit).toHaveCount(7);
  await expect(rowOn(page, 3).locator("[data-lit]")).toHaveCount(0);
});

/**
 * Marks the chart each time a piece in it starts to fade, so a test can
 * tell a fade from a piece that dims at once.
 */
const markFades = (page: Page) =>
  chartOn(page).evaluate((chart) =>
    chart.addEventListener("transitionrun", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (event.propertyName !== "opacity") return;
      chart.dataset.fades = String(Number(chart.dataset.fades ?? 0) + 1);
    }),
  );

/** How the bars would move to a new length. */
const glide = (page: Page) =>
  barOn(page, 10)
    .locator("..")
    .evaluate((bar) => getComputedStyle(bar).transitionProperty);

test("words about a bar dim the others with a short fade, and a bar glides to a new length", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markFades(page);

  await wordsOn(page, "the eighth").hover();

  await expect(chartOn(page)).toHaveAttribute("data-fades", /^[1-9]/);
  await expect(barOn(page, 10)).toHaveCSS("opacity", "0.4");
  expect(await glide(page)).toContain("width");
});

test("with reduced motion, words about a bar dim the others at once, and a bar takes a new length without gliding", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markFades(page);

  await wordsOn(page, "the eighth").hover();

  await expect(barOn(page, 10)).toHaveCSS("opacity", "0.4");
  await expect(chartOn(page)).not.toHaveAttribute("data-fades");
  expect(await glide(page)).not.toContain("width");
});

/** Whether a piece's text is cut, and how many lines it takes. */
const linesOf = (piece: Locator) =>
  piece.evaluate((text) => ({
    cut: text.scrollWidth > text.clientWidth,
    lines: Math.round(
      text.getBoundingClientRect().height /
        Number.parseFloat(getComputedStyle(text).lineHeight),
    ),
  }));

test("nothing overflows the pane, at the smallest screen's pane and at a pane 360 pixels wide; the long name and the second figure's long name wrap rather than being cut, and the second figure leaves the names and the bars their room", async ({
  page,
}) => {
  for (const [width, height, cap] of [
    [1366, 650, 128],
    [360, 740, 96],
  ]) {
    const at = `${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => paneOn(page).evaluate((pane) => pane.clientWidth))
      .toBeLessThanOrEqual(width);

    const overflow = await paneOn(page).evaluate((pane) => {
      const frame = pane.getBoundingClientRect();
      const drawn = pane.querySelectorAll(
        "a2ui-react-labelledbars [aria-hidden='true'], a2ui-react-labelledbars [aria-hidden='true'] *",
      );
      const outside = [...drawn].flatMap((piece) => {
        const at = piece.getBoundingClientRect();
        return at.left < frame.left - 0.5 || at.right > frame.right + 0.5
          ? [piece.textContent]
          : [];
      });
      return {
        across: pane.scrollWidth - pane.clientWidth,
        down: pane.scrollHeight - pane.clientHeight,
        outside,
      };
    });
    expect(overflow, at).toEqual({ across: 0, down: 0, outside: [] });

    const name = rowOn(page, 8).locator("[data-amount]").first();
    await expect(name).toHaveText(longName);
    const named = await linesOf(name);
    expect(named.cut, at).toBe(false);
    expect(named.lines, at).toBeGreaterThan(1);
    // However many lines the name takes, its bar keeps its height.
    expect((await boxOf(barOn(page, 8))).height).toBeCloseTo(
      (await boxOf(barOn(page, 10))).height,
      0,
    );

    // The second figure's name wraps inside its capped column, and its
    // figure stays whole on its last line.
    const second = await linesOf(besideOn(page));
    expect(second.cut, at).toBe(false);
    expect(second.lines, at).toBeGreaterThan(1);
    const [names, bars, figures] = await rowOn(page, 8)
      .locator(":scope > span")
      .evaluateAll((columns) =>
        columns.map((column) => column.getBoundingClientRect().width),
      );
    const chart = (await boxOf(chartOn(page))).width;
    expect(figures, at).toBeLessThanOrEqual(cap + 0.5);
    expect(names / chart, at).toBeGreaterThan(0.25);
    expect(bars / chart, at).toBeGreaterThan(0.3);
    await expect(besideOn(page).locator("span").last()).toHaveText("1.1%");
    // The bar's own figure stays level with its bar.
    const figure = await boxOf(
      rowOn(page, 8).locator(":scope > span").nth(2).locator("span").first(),
    );
    const barBox = await boxOf(barOn(page, 8));
    expect(
      Math.abs(figure.y + figure.height / 2 - (barBox.y + barBox.height / 2)),
      at,
    ).toBeLessThanOrEqual(3);
  }
});
