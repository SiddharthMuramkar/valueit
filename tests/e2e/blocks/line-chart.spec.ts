import { expect, type Locator, type Page, test } from "@playwright/test";

// LineChart alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is Fundamentals of Finance Lesson 9's
// W3: what his bond's promise is worth at each rate from 0.5% to 4.5%,
// against today's price, with a marker at the rate the Student tries. Past
// 2.5% the gap to the price falls below zero, and one figure with a long
// name is refused by its finance rule.

const title = "What the promise is worth at each rate, in dollars";
const longName = "The last payment, had it been due a year before today";

const blockOn = (page: Page) => page.locator("#line-chart");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const chartOn = (page: Page) =>
  paneOn(page).getByRole("figure", { name: title });

/** One figure under the chart, its name and its figure, by its name. */
const readingOn = (page: Page, name: string) =>
  chartOn(page)
    .locator("dl > div")
    .filter({ has: page.locator("dt").getByText(name, { exact: true }) });

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

/** The marks in the drawing that are lit, and the entries under it. */
const litOn = (page: Page) => chartOn(page).locator("[data-lit]");

/** The marker's line down the drawing. */
const markerOn = (page: Page) =>
  chartOn(page).locator("span.inset-y-0.w-0\\.5");

/** The marker's place, written above the drawing. */
const markerPlaceOn = (page: Page) =>
  chartOn(page).locator('[aria-hidden="true"] span.truncate.font-medium');

/**
 * Writes over each place written inside a piece with other words, keeping
 * every element around the words as the chart drew it.
 */
const writeOver = (piece: Locator, places: string[], words: string) =>
  piece.evaluate(
    (element, { places, words }) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let written = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeValue && places.includes(node.nodeValue.trim())) {
          node.nodeValue = words;
          written += 1;
        }
      }
      if (written !== places.length)
        throw new Error(`Wrote over ${written} of ${places.join(", ")}`);
    },
    { places, words },
  );

/** Each piece of the chart outside the pane, from side to side. */
const outsideThePane = (page: Page) =>
  paneOn(page).evaluate((pane) => {
    const frame = pane.getBoundingClientRect();
    const outside = [...pane.querySelectorAll("figure, figure *")].flatMap(
      (piece) => {
        const at = piece.getBoundingClientRect();
        if (at.width === 0 && at.height === 0) return [];
        // The table for a screen reader is clipped to a box of one pixel.
        if (piece.closest(".sr-only")) return [];
        return at.left < frame.left - 0.5 || at.right > frame.right + 0.5
          ? [`${piece.tagName} ${piece.textContent}`]
          : [];
      },
    );
    return {
      across: pane.scrollWidth - pane.clientWidth,
      down: pane.scrollHeight - pane.clientHeight,
      outside,
    };
  });

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#line-chart");
  await expect(chartOn(page)).toBeVisible();
});

test("LineChart is a figure named by its title, with a table of every point's figure, a key and the figures under it, where a refused figure is a dash a screen reader hears as no figure", async ({
  page,
}) => {
  await expect(chartOn(page)).toMatchAriaSnapshot(`
    - figure "${title}":
      - text: ${title}
      - table "${title}, point by point":
        - caption: ${title}, point by point
        - rowgroup:
          - row:
            - columnheader "Rate"
            - columnheader "Value of the promise"
        - rowgroup:
          - row:
            - rowheader "0.5%"
            - cell "1,243.26"
          - row:
            - rowheader "1%"
            - cell "1,189.43"
          - row:
            - rowheader "1.5%"
            - cell "1,138.33"
          - row:
            - rowheader "2%"
            - cell "1,089.83"
          - row:
            - rowheader "2.5%"
            - cell "1,043.76"
          - row:
            - rowheader "3%"
            - cell "1,000.00"
          - row:
            - rowheader "3.5%"
            - cell "958.42"
          - row:
            - rowheader "4%"
            - cell "918.89"
          - row:
            - rowheader "4.5%"
            - cell "881.31"
      - list "Key":
        - listitem: Value of the promise
        - listitem: Price today 1,043.76
        - listitem: Rates you can try 1% to 4%
      - term: Rate tried
      - definition: 2%
      - term: Value at the rate tried
      - definition: 1,089.83
      - term: Gap to the price
      - definition: "46.07"
      - term: ${longName}
      - definition: "no figure: its finance rule refused these amounts"
  `);

  // On screen the refused figure is only a dash.
  await expect(
    readingOn(page, longName).locator('dd [aria-hidden="true"]'),
  ).toHaveText("—");
});

test("words about the line light it, drawn over a wide stroke since SVG draws no outline, with each of its points and its key", async ({
  page,
}) => {
  await expect(litOn(page)).toHaveCount(0);

  await wordsOn(page, "the line").hover();

  await expect(chartOn(page).locator("svg g[data-lit]")).toHaveCount(1);
  // The line is drawn twice: first the wide stroke, then the line on it.
  const halo = chartOn(page).locator("svg polyline").first();
  await expect(halo).toHaveCSS("visibility", "visible");
  await expect(halo).toHaveCSS("stroke", "rgb(237, 240, 247)");
  // Each of the nine points lights with it, unringed.
  const points = chartOn(page).locator("span[data-lit]");
  await expect(points).toHaveCount(9);
  await expect(points.first()).toHaveCSS("outline-style", "none");
  await expect(
    chartOn(page).getByRole("listitem").filter({ hasText: "Value of" }),
  ).toHaveAttribute("data-lit", "true");

  await page.mouse.move(0, 0);
  await expect(litOn(page)).toHaveCount(0);
  await expect(halo).toHaveCSS("visibility", "hidden");
});

test("words about one point light that point alone, ringed, at its place along the line", async ({
  page,
}) => {
  await wordsOn(page, "its value at 1%").focus();

  await expect(litOn(page)).toHaveCount(1);
  const point = litOn(page).first();
  await expect(point).toHaveCSS("outline-style", "solid");
  // 1% is the second of nine points from 0.5% to 4.5%: an eighth across.
  expect(await point.evaluate((dot) => dot.style.left)).toBe("12.5%");
});

test("words about a figure light it and its dot on the marker, and words about the flat line light the line and its key", async ({
  page,
}) => {
  await wordsOn(page, "the promise is worth").hover();
  await expect(litOn(page)).toHaveCount(2);
  await expect(readingOn(page, "Value at the rate tried")).toHaveAttribute(
    "data-lit",
    "true",
  );

  await wordsOn(page, "the price today").hover();
  const flat = chartOn(page).locator("svg g[data-lit]");
  await expect(flat.locator("line").first()).toHaveCSS("visibility", "visible");
  await expect(
    chartOn(page).getByRole("listitem").filter({ hasText: "Price today" }),
  ).toHaveAttribute("data-lit", "true");
  await expect(litOn(page)).toHaveCount(2);
});

test("words about the marker light its line, its place written above the drawing, unringed, and its reading under the chart", async ({
  page,
}) => {
  await wordsOn(page, "the rate tried").hover();

  await expect(litOn(page)).toHaveCount(3);
  const place = markerPlaceOn(page);
  await expect(place).toHaveText("2%");
  await expect(place).toHaveAttribute("data-lit", "true");
  await expect(place).toHaveCSS("outline-style", "none");
  await expect(markerOn(page)).toHaveAttribute("data-lit", "true");
  await expect(readingOn(page, "Rate tried")).toHaveAttribute(
    "data-lit",
    "true",
  );

  // Words about anything else dim it with the rest.
  await wordsOn(page, "the gap").hover();
  await expect(place).not.toHaveAttribute("data-lit");
  await expect(place).toHaveCSS("opacity", "0.4");
});

test("words about the stretch light its band, from the first rate to try to the last, and its entry in the key", async ({
  page,
}) => {
  const band = chartOn(page).locator("span.inset-y-0.border-dashed");
  // From 1% to 4%, along points from 0.5% to 4.5%.
  expect(await band.evaluate((span) => span.style.left)).toBe("12.5%");
  expect(await band.evaluate((span) => span.style.width)).toBe("75%");

  await wordsOn(page, "the rates you can try").hover();

  await expect(litOn(page)).toHaveCount(2);
  await expect(band).toHaveAttribute("data-lit", "true");
  await expect(
    chartOn(page).getByRole("listitem").filter({ hasText: "Rates you can" }),
  ).toHaveAttribute("data-lit", "true");
});

test("moving the rate moves the marker and its figures, takes the gap below zero, and marks the figures that changed", async ({
  page,
}) => {
  const marker = markerOn(page);
  expect(await marker.evaluate((line) => line.style.left)).toBe("37.5%");
  await expect(chartOn(page).locator("[data-changed]")).toHaveCount(0);

  await paneOn(page).getByRole("spinbutton", { name: "Rate to try" }).fill("3");

  await expect(
    readingOn(page, "Rate tried").getByRole("definition"),
  ).toHaveText("3%");
  await expect(
    readingOn(page, "Value at the rate tried").getByRole("definition"),
  ).toHaveText("1,000.00");
  await expect(
    readingOn(page, "Gap to the price").getByRole("definition"),
  ).toHaveText("−43.76");
  await expect
    .poll(() => marker.evaluate((line) => line.style.left))
    .toBe("62.5%");
  await expect(chartOn(page).locator("[data-changed]")).toHaveCount(3);
  // The line and its table hold still: only the rate tried moved.
  await expect(
    chartOn(page).getByRole("row", { name: "3% 1,000.00" }),
  ).toBeAttached();

  await paneOn(page).getByRole("spinbutton", { name: "Rate to try" }).fill("4");
  await expect(
    readingOn(page, "Gap to the price").getByRole("definition"),
  ).toHaveText("−124.87");

  // A rate between two points is written as it was set, and the marker
  // stands between them.
  await paneOn(page)
    .getByRole("spinbutton", { name: "Rate to try" })
    .fill("2.25");
  await expect(
    readingOn(page, "Rate tried").getByRole("definition"),
  ).toHaveText("2.25%");
  await expect
    .poll(() => marker.evaluate((line) => line.style.left))
    .toBe("43.75%");
});

/**
 * Marks the chart each time a figure in it starts to fade, so a test can
 * tell a fade from a figure that dims at once.
 */
const markFades = (page: Page) =>
  chartOn(page).evaluate((chart) =>
    chart.addEventListener("transitionrun", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (event.propertyName !== "opacity") return;
      chart.dataset.fades = String(Number(chart.dataset.fades ?? 0) + 1);
    }),
  );

test("words about the line dim the rest with a short fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markFades(page);

  await wordsOn(page, "the line").hover();

  await expect(chartOn(page)).toHaveAttribute("data-fades", /^[1-9]/);
  await expect(readingOn(page, "Gap to the price")).toHaveCSS("opacity", "0.4");
});

test("with reduced motion, words about the line dim the rest at once, with no fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markFades(page);

  await wordsOn(page, "the line").hover();

  await expect(readingOn(page, "Gap to the price")).toHaveCSS("opacity", "0.4");
  await expect(chartOn(page)).not.toHaveAttribute("data-fades");
});

test("nothing overflows the pane, at the smallest screen's pane and at a pane 360 pixels wide; the labels along the bottom never touch, and a long name wraps rather than being cut", async ({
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

    expect(await outsideThePane(page), `${width} × ${height}`).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });

    // The labels along the bottom that are shown, left to right, each
    // clear of the one before.
    const labels = await chartOn(page)
      .locator(".truncate.text-muted-foreground")
      .evaluateAll((spans) =>
        spans
          .filter((span) => getComputedStyle(span).display !== "none")
          .map((span) => {
            const range = document.createRange();
            range.selectNodeContents(span);
            const words = range.getBoundingClientRect();
            return {
              text: span.textContent,
              left: words.left,
              right: words.right,
            };
          }),
      );
    expect(labels.length, `${width} × ${height}`).toBeGreaterThanOrEqual(3);
    expect(labels.at(-1)?.text).toBe("4.5%");
    for (const [at, label] of labels.entries()) {
      if (at > 0)
        expect(label.left, `${label.text} at ${width}`).toBeGreaterThanOrEqual(
          labels[at - 1].right,
        );
    }

    const name = readingOn(page, longName).getByRole("term");
    await expect(name).toHaveText(longName);
    const cut = await name.evaluate(
      (term) => term.scrollWidth > term.clientWidth,
    );
    expect(cut, `${width} × ${height}`).toBe(false);
  }
});

test("a point's long name, where the marker and the stretch's ends land on named points, wraps in the key and the readings, is cut above the drawing, and never leaves the pane", async ({
  page,
}) => {
  // A chart with named points writes a point's name wherever its marker or
  // the stretch's ends land on one. The sample's points are rates, so its
  // places are written over with such a name, the way a downgrade's chart
  // names its ratings.
  const named = "BB+, the highest rating below investment grade: high yield";
  // Near the left end, where the name above the drawing must slide inside.
  await paneOn(page).getByRole("spinbutton", { name: "Rate to try" }).fill("1");
  await expect(markerPlaceOn(page)).toHaveText("1%");
  await writeOver(
    chartOn(page).getByRole("listitem").filter({ hasText: "Rates you can" }),
    ["1%", "4%"],
    named,
  );
  await writeOver(
    readingOn(page, "Rate tried").getByRole("definition"),
    ["1%"],
    named,
  );
  await writeOver(markerPlaceOn(page), ["1%"], named);

  for (const [width, height] of [
    [1366, 650],
    [360, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => paneOn(page).evaluate((pane) => pane.clientWidth))
      .toBeLessThanOrEqual(width);
    await expect(markerPlaceOn(page)).toHaveText(named);

    expect(await outsideThePane(page), `${width} × ${height}`).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });
    // The marker's own name keeps a line of its own width, beside or above
    // the place it is at.
    const term = readingOn(page, "Rate tried").getByRole("term");
    const lines = await term.evaluate(
      (dt) =>
        dt.getBoundingClientRect().height /
        Number.parseFloat(getComputedStyle(dt).lineHeight),
    );
    expect(lines, `${width} × ${height}`).toBeLessThan(1.5);
  }
});
