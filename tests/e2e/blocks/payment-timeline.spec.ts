import { expect, type Page, test } from "@playwright/test";

// PaymentTimeline alone, in the stand-in build's gallery of Building blocks:
// no Lesson and no database. Its sample is Fundamentals of Finance Lesson 8's
// catering client paying 1,000 a year for ever, at 10%: ten payments on the
// time line, then a mark for every payment after year 10, more places than fit
// across a narrow pane. It adds this year's payment, paid already and given no
// value today, and a van Maya buys, money out with a long name, whose year and
// price the Student moves: bought before today, presentValue refuses its value
// today.

const blockOn = (page: Page) => page.locator("#payment-timeline");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const tableOn = (page: Page) =>
  paneOn(page).getByRole("table", {
    name: "The client's 1,000 a year, at 10%",
  });

/** The drawing, which a screen reader skips for the table. */
const drawingOn = (page: Page) => paneOn(page).locator(".pt-grid");

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const sliderOn = (page: Page, name: string) =>
  paneOn(page).getByRole("spinbutton", { name });

/** What the drawing shows in one of its rows, place by place, total last. */
const shown = (page: Page, row: "label" | "paid" | "year" | "today") =>
  drawingOn(page).locator(`.pt-${row}`);

const van = "The van Maya buys to carry the catering client's orders";
const thisYear = "This year's payment, paid already, not counted";
const tenYears = Array.from({ length: 10 }, (_, at) => `Year ${at + 1}`);

/** What 1,000 at the end of each of years 1 to 10 is worth today, at 10%. */
const worthToday = [
  "909.09",
  "826.45",
  "751.31",
  "683.01",
  "620.92",
  "564.47",
  "513.16",
  "466.51",
  "424.10",
  "385.54",
];

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#payment-timeline");
  await expect(tableOn(page)).toBeAttached();
});

test("a screen reader reads PaymentTimeline as a table named by its title: each payment with its year, its amount and its value today, the forever mark's year with it, then the total; a minus a true minus, a refused value today heard as no figure, and one not counted as none", async ({
  page,
}) => {
  await expect(tableOn(page)).toMatchAriaSnapshot(`
    - table "The client's 1,000 a year, at 10%":
      - caption: The client's 1,000 a year, at 10%
      - rowgroup:
        - row:
          - cell
          - columnheader "Year"
          - columnheader "Payment"
          - columnheader "Worth today"
      - rowgroup:
        - row:
          - rowheader "${van}"
          - cell "Year −1"
          - cell "−500"
          - 'cell "no figure: its finance rule refused these amounts"'
        - row:
          - rowheader "${thisYear}"
          - cell "Today"
          - cell "1,000"
          - cell "none"
${tenYears
  .map(
    (year, at) => `        - row:
          - rowheader "${year}"
          - cell "${year}"
          - cell "1,000"
          - cell "${worthToday[at]}"`,
  )
  .join("\n")}
        - row:
          - rowheader "Year 11 on"
          - cell "Year 10, forever"
          - cell "10,000"
          - cell "3,855.43"
        - row:
          - rowheader "Every payment from year 1"
          - cell
          - cell
          - cell "10,000.00"
  `);
  await expect(drawingOn(page)).toHaveAttribute("aria-hidden", "true");
});

test("on screen each payment stands on the time line in order of its year, its value today beneath it, the van hanging below the axis and its refused value today a dash, this year's payment with none, and the forever mark last, off the scale, with its year", async ({
  page,
}) => {
  // A name that only says its year is left to the year beneath.
  await expect(shown(page, "label")).toHaveText([
    van,
    thisYear,
    ...tenYears.map(() => ""),
    "Year 11 on",
    "Every payment from year 1",
  ]);
  await expect(shown(page, "year")).toHaveText([
    "Year −1",
    "Today",
    ...tenYears,
    "Year 10 forever",
  ]);
  await expect(shown(page, "paid")).toHaveText([
    "−500",
    "1,000",
    ...tenYears.map(() => "1,000"),
    "10,000",
    "",
  ]);
  await expect(shown(page, "today")).toHaveText([
    "—",
    "",
    ...worthToday,
    "3,855.43",
    "10,000.00",
  ]);
  // Every year from a year ago to year 10 has its payment: no break.
  await expect(drawingOn(page).locator(".pt-plot[data-break]")).toHaveCount(0);
  await expect(drawingOn(page).locator(".pt-plot[data-forever]")).toHaveCount(
    1,
  );

  // The van's outline hangs from the axis this year's payment stands on.
  const outlines = drawingOn(page).locator(".pt-bar-paid");
  const [hanging, standing] = await Promise.all(
    [0, 1].map((at) => outlines.nth(at).boundingBox()),
  );
  expect(hanging?.y).toBeCloseTo(
    (standing?.y ?? 0) + (standing?.height ?? 0),
    0,
  );
  expect(hanging?.height).toBeCloseTo((standing?.height ?? 0) / 2, 0);

  // Each value today is filled inside its payment, smaller the later it
  // comes; the forever mark, off the scale, has no bars.
  await expect(outlines).toHaveCount(12);
  const fills = drawingOn(page).locator(".pt-bar-today");
  const heights = await fills.evaluateAll((all) =>
    all.map((fill) => fill.getBoundingClientRect().height),
  );
  expect(heights).toHaveLength(10);
  for (const [at, height] of heights.slice(1).entries()) {
    expect(height).toBeLessThan(heights[at]);
  }
});

test("words about a payment light its name, its figure, its outline and its year; words about its value today light its fill and figure alone; the rest dims", async ({
  page,
}) => {
  const lit = drawingOn(page).locator("[data-lit]");
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "worth far less now").hover();
  await expect(lit).toHaveCount(2);
  await expect(lit.nth(0)).toHaveClass(/pt-bar-today/);
  await expect(lit.nth(1)).toHaveText("385.54");
  await expect(shown(page, "today").nth(2)).toHaveCSS("opacity", "0.4");

  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(0);

  // Its name only says its year, so the year beneath stands for it.
  await wordsOn(page, "The tenth payment").focus();
  await expect(lit).toHaveText(["1,000", "", "Year 10"]);
  await expect(lit.nth(1)).toHaveClass(/pt-bar-paid/);

  await wordsOn(page, "everything after it").focus();
  await expect(lit).toHaveText(["Year 11 on", "10,000", "Year 10 forever"]);

  await wordsOn(page, "worth only this much today").focus();
  await expect(lit).toHaveText(["3,855.43"]);

  await wordsOn(page, "10,000.00 today").focus();
  await expect(lit).toHaveText(["10,000.00"]);

  await wordsOn(page, "the van").focus();
  await expect(lit).toHaveText([van, "−500", "", "Year −1"]);

  await wordsOn(page, "This year's payment").focus();
  await expect(lit).toHaveText([thisYear, "1,000", "", "Today"]);

  // What is not drawn is not there for words to point at: this year's
  // payment has no value today, and the total no payments added up.
  await expect(shown(page, "today").nth(1)).not.toHaveAttribute("data-amount");
  await expect(shown(page, "paid").last()).not.toHaveAttribute("data-amount");
});

test("moving the van's year moves it along the time line among the payments, works out what it is worth today once it is not before today, and marks what changed; moved far before today, the time line breaks", async ({
  page,
}) => {
  const changed = drawingOn(page).locator("[data-changed]");
  await expect(changed).toHaveCount(0);

  await sliderOn(page, "Year Maya buys the van").fill("3");

  await expect(shown(page, "label")).toHaveText([
    thisYear,
    "",
    "",
    van,
    ...tenYears.slice(2).map(() => ""),
    "Year 11 on",
    "Every payment from year 1",
  ]);
  await expect(shown(page, "year")).toHaveText([
    "Today",
    "Year 1",
    "Year 2",
    "Year 3",
    ...tenYears.slice(2),
    "Year 10 forever",
  ]);
  await expect(shown(page, "today").nth(3)).toHaveText("−375.66");
  await expect(changed).toHaveText(["Year 3", "−375.66"]);
  await expect(drawingOn(page).locator(".pt-plot[data-break]")).toHaveCount(0);
  await expect(tableOn(page).getByRole("row").nth(4)).toHaveText(
    `${van}Year 3−500−375.66`,
  );

  // Three years before today, it is refused again, and far from today.
  await sliderOn(page, "Year Maya buys the van").fill("-3");
  await expect(shown(page, "year").first()).toHaveText("Year −3");
  await expect(shown(page, "today").first()).toHaveText("—");
  await expect(drawingOn(page).locator(".pt-plot[data-break]")).toHaveCount(1);
  await expect(drawingOn(page).locator(".pt-plot").nth(1)).toHaveAttribute(
    "data-break",
  );

  // A dearer van hangs deeper; the payments' figures stay as they are.
  await sliderOn(page, "Price of the van").fill("800");
  await expect(shown(page, "paid").first()).toHaveText("−800");
  await expect(changed).toHaveText(["−800"]);
  await expect(shown(page, "today").last()).toHaveText("10,000.00");
});

/** Counts the bars that start to glide, so a test can tell a glide from a jump. */
const countGlides = (page: Page) =>
  drawingOn(page).evaluate((drawing) =>
    drawing.addEventListener("transitionrun", (event) => {
      if (!(event.target instanceof Element)) return;
      if (!event.target.classList.contains("pt-bar")) return;
      drawing.dataset.glides = String(Number(drawing.dataset.glides ?? 0) + 1);
    }),
  );

test("when the van's price moves, the bars glide to their new places on the scale", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await countGlides(page);

  await sliderOn(page, "Price of the van").fill("1000");

  await expect(drawingOn(page)).toHaveAttribute("data-glides", /^[1-9]/);
});

test("with reduced motion, the bars take their new places at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await countGlides(page);

  await sliderOn(page, "Price of the van").fill("1000");

  await expect(shown(page, "paid").first()).toHaveText("−1,000");
  await expect(drawingOn(page)).not.toHaveAttribute("data-glides");
});

/** How far the pane scrolls, and any piece of the drawing outside its frame. */
const overflowOf = (page: Page) =>
  paneOn(page).evaluate((pane) => {
    const frame = pane.getBoundingClientRect();
    const outside = [
      ...pane.querySelectorAll(
        ".payment-timeline *:not(style, table, table *)",
      ),
    ].flatMap((piece) => {
      const at = piece.getBoundingClientRect();
      return at.left < frame.left - 0.5 || at.right > frame.right + 0.5
        ? [piece.className || piece.textContent]
        : [];
    });
    return {
      across: pane.scrollWidth - pane.clientWidth,
      down: pane.scrollHeight - pane.clientHeight,
      outside,
    };
  });

/** Whether time runs across: the years side by side on one line, or one under another. */
const timeRuns = (page: Page) =>
  shown(page, "year").evaluateAll((all) => {
    const [first, second] = all.map((year) => year.getBoundingClientRect());
    return Math.abs(first.top - second.top) < 1 && second.left > first.right
      ? "across"
      : first.left === second.left && second.top >= first.bottom - 1
        ? "down"
        : "neither";
  });

for (const [width, height, runs] of [
  [1366, 650, "across"],
  [480, 740, "down"],
  [360, 740, "down"],
] as const) {
  test(`at ${width} × ${height}, time runs ${runs} the pane, and nothing of its thirteen places and total overflows it or makes it scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => paneOn(page).evaluate((pane) => pane.clientWidth))
      .toBeLessThanOrEqual(width);

    await expect.poll(() => timeRuns(page)).toBe(runs);
    expect(await overflowOf(page)).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });

    // Across, the figures stay large enough to read, and the total has a
    // line of its own under the time line, inside the pane.
    if (runs === "across") {
      const size = await drawingOn(page).evaluate((drawing) =>
        Number.parseFloat(getComputedStyle(drawing).fontSize),
      );
      expect(size).toBeGreaterThanOrEqual(10);
      const [total, lastYear] = await Promise.all([
        drawingOn(page).locator(".pt-total").boundingBox(),
        shown(page, "today").nth(12).boundingBox(),
      ]);
      expect(total?.y).toBeGreaterThan(
        (lastYear?.y ?? 0) + (lastYear?.height ?? 0) - 1,
      );
    }

    // A long name is never cut across: it wraps, to three lines across the
    // pane and two down it, and the table holds it whole.
    const name = shown(page, "label").first();
    await expect(name).toHaveText(van);
    const lines = await name.evaluate((label) => ({
      cut: label.scrollWidth > label.clientWidth,
      lines: Math.round(
        label.clientHeight /
          Number.parseFloat(getComputedStyle(label).lineHeight),
      ),
    }));
    expect(lines.cut).toBe(false);
    expect(lines.lines).toBeLessThanOrEqual(runs === "across" ? 3 : 2);
  });
}
