import { expect, type Page, test } from "@playwright/test";

// FigureTable alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is what each of a run of payments is
// worth today, at a rate the Student sets, with a figure below zero, a long
// name and a payment dated before today, which presentValue refuses.

const blockOn = (page: Page) => page.locator("#figure-table");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const tableOn = (page: Page) =>
  paneOn(page).getByRole("table", { name: "What each payment is worth today" });

/** A row of the table, by the name that heads it. */
const rowOn = (page: Page, name: string) =>
  tableOn(page)
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name, exact: true }) });

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const longName = "Year 3, the last payment and the deposit paid back together";

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#figure-table");
  await expect(tableOn(page)).toBeVisible();
});

test("FigureTable is a table named by its title: each heading heads a column, each name heads its row, a minus is a true minus, and a refused figure is a dash a screen reader hears as no figure", async ({
  page,
}) => {
  await expect(tableOn(page)).toMatchAriaSnapshot(`
    - table "What each payment is worth today":
      - caption: What each payment is worth today
      - rowgroup:
        - row:
          - cell
          - columnheader "Payment"
          - columnheader "Rate"
          - columnheader "Present value"
      - rowgroup:
        - row:
          - rowheader "Year 1"
          - cell "1,000"
          - cell "8.0%"
          - cell "925.93"
        - row:
          - rowheader "Year 2"
          - cell "1,000"
          - cell "8.5%"
          - cell "849.46"
        - row:
          - rowheader "${longName}"
          - cell "1,500"
          - cell "9.0%"
          - cell "1,158.28"
        - row:
          - rowheader "The fee, paid today"
          - cell "−250"
          - cell "8.0%"
          - cell "−250.00"
        - row:
          - rowheader "A payment dated before today"
          - cell "400"
          - cell "8.0%"
          - 'cell "no figure: its finance rule refused these amounts"'
  `);

  // On screen the refused figure is only a dash.
  const refused = rowOn(page, "A payment dated before today")
    .getByRole("cell")
    .last();
  await expect(refused.locator('[aria-hidden="true"]')).toHaveText("—");
});

test("words about one figure light that figure alone, and words about a row light its name and every figure in it", async ({
  page,
}) => {
  const yearTwo = rowOn(page, "Year 2");
  const lit = blockOn(page).locator("table [data-lit]");
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "what it is worth now").hover();
  await expect(lit).toHaveText(["849.46"]);
  await expect(yearTwo.getByRole("cell").last()).toHaveAttribute(
    "data-lit",
    "true",
  );

  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "the payment in year 2").focus();
  await expect(lit).toHaveText(["Year 2", "1,000", "8.5%", "849.46"]);
  await expect(yearTwo.getByRole("rowheader")).toHaveAttribute(
    "data-lit",
    "true",
  );
});

test("moving the rate changes the rates and present values, and marks the figures that changed", async ({
  page,
}) => {
  await expect(blockOn(page).locator("[data-changed]")).toHaveCount(0);

  await paneOn(page)
    .getByRole("spinbutton", { name: "Rate for year 1" })
    .fill("10");

  await expect(rowOn(page, "Year 1").getByRole("cell")).toHaveText([
    "1,000",
    "10.0%",
    "909.09",
  ]);
  await expect(rowOn(page, "Year 2").getByRole("cell")).toHaveText([
    "1,000",
    "10.5%",
    "818.98",
  ]);
  // The fee is paid today, so the rate does not change what it is worth.
  await expect(rowOn(page, "The fee, paid today").getByRole("cell")).toHaveText(
    ["−250", "10.0%", "−250.00"],
  );
  await expect(blockOn(page).locator("[data-changed]")).toHaveText([
    "10.0%",
    "909.09",
    "10.5%",
    "818.98",
    "11.0%",
    "1,096.79",
    "10.0%",
    "10.0%",
  ]);
});

/**
 * Marks the table each time a figure in it starts to fade, so a test can
 * tell a fade from a figure that dims at once.
 */
const markFades = (page: Page) =>
  tableOn(page).evaluate((table) =>
    table.addEventListener("transitionrun", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (event.propertyName !== "opacity") return;
      table.dataset.fades = String(Number(table.dataset.fades ?? 0) + 1);
    }),
  );

test("words about one figure dim the others with a short fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markFades(page);

  await wordsOn(page, "what it is worth now").hover();

  await expect(tableOn(page)).toHaveAttribute("data-fades", /^[1-9]/);
  await expect(rowOn(page, "Year 1").getByRole("cell").first()).toHaveCSS(
    "opacity",
    "0.4",
  );
});

test("with reduced motion, words about one figure dim the others at once, with no fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markFades(page);

  await wordsOn(page, "what it is worth now").hover();

  await expect(rowOn(page, "Year 1").getByRole("cell").first()).toHaveCSS(
    "opacity",
    "0.4",
  );
  await expect(tableOn(page)).not.toHaveAttribute("data-fades");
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

    const overflow = await paneOn(page).evaluate((pane) => {
      const frame = pane.getBoundingClientRect();
      const outside = [...pane.querySelectorAll("table, table *")].flatMap(
        (piece) => {
          const at = piece.getBoundingClientRect();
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
    expect(overflow, `${width} × ${height}`).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });

    const name = tableOn(page).getByRole("rowheader", { name: longName });
    await expect(name).toHaveText(longName);
    const cut = await name.evaluate(
      (cell) => cell.scrollWidth > cell.clientWidth,
    );
    expect(cut, `${width} × ${height}`).toBe(false);
  }
});
