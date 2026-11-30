import { expect, type Locator, type Page, test } from "@playwright/test";

// ScatterPlot alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is Lesson 10's Draw your own line:
// Maya's ten winter mornings, a line the Student steers by its slope and its
// height, a stick from every morning to it, and a day the Student marks. It
// carries a long label, a guide below zero beyond the mornings, and a morning
// whose count a finance rule refuses.

const blockOn = (page: Page) => page.locator("#scatter-plot");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const plotOn = (page: Page) =>
  paneOn(page).getByRole("figure", { name: "Ten winter mornings at the cart" });

const keyOn = (page: Page) => plotOn(page).getByRole("list", { name: "Key" });

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const sliderOn = (page: Page, name: string) =>
  paneOn(page).getByRole("spinbutton", { name });

/** Every lit mark and key entry in the plot. */
const litOn = (page: Page) => plotOn(page).locator("[data-lit]");

/** The marks drawn of one kind: point, ring, crossing, line, gap or guide. */
const marksOn = (page: Page, mark: string) =>
  plotOn(page).locator(`[data-mark="${mark}"]`);

/**
 * A stroke of the line or the gap as drawn, the last: for the line, its full
 * stroke between the first and the last morning.
 */
const strokeOf = (page: Page, mark: "line" | "gap") =>
  marksOn(page, mark).locator("line").last();

const longLabel = "Day 10, the warmest of the ten mornings";

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#scatter-plot");
  await expect(plotOn(page)).toBeVisible();
});

test("ScatterPlot is a figure named by its title: its key names what is drawn with the marked day's and the guides' figures, and the line's for screen readers, a table gives every point's figures, and a refused figure is a dash a screen reader hears as no figure, with a note", async ({
  page,
}) => {
  await expect(plotOn(page)).toMatchAriaSnapshot(`
    - figure "Ten winter mornings at the cart":
      - text: Ten winter mornings at the cart
      - list "Key":
        - listitem: "Your line: its height where x is 0, 10, and its slope, −0.5"
        - listitem: Day marked (4.0, 12)
        - listitem: "Average temperature: 6.4"
        - listitem: "A frosty morning: −1.0"
      - paragraph: "Day 11, uncounted is not drawn: its finance rule refused its amounts."
      - table "Ten winter mornings at the cart":
        - caption: Ten winter mornings at the cart
        - rowgroup:
          - row:
            - cell
            - columnheader "Morning temperature, °C"
            - columnheader "Hot chocolates sold"
        - rowgroup:
          - row:
            - rowheader "Point 1"
            - cell "1.0"
            - cell "14"
          - row:
            - rowheader "Point 2"
            - cell "2.0"
            - cell "10"
          - row:
            - rowheader "Point 3"
            - cell "4.0"
            - cell "12"
          - row:
            - rowheader "Point 4"
            - cell "5.0"
            - cell "8"
          - row:
            - rowheader "Point 5"
            - cell "6.0"
            - cell "9"
          - row:
            - rowheader "Point 6"
            - cell "6.0"
            - cell "6"
          - row:
            - rowheader "Point 7"
            - cell "8.0"
            - cell "3"
          - row:
            - rowheader "Point 8"
            - cell "9.0"
            - cell "4"
          - row:
            - rowheader "Point 9"
            - cell "11.0"
            - cell "3"
          - row:
            - rowheader "${longLabel}"
            - cell "12.0"
            - cell "1"
          - row:
            - rowheader "Day 11, uncounted"
            - cell "3.0"
            - 'cell "no figure: its finance rule refused these amounts"'
  `);

  // The drawing is hidden from screen readers, which have the table: ten
  // dots for the ten mornings with figures, and none for the refused one.
  await expect(
    plotOn(page).locator('[aria-hidden="true"] [data-mark="point"]'),
  ).toHaveCount(10);
});

test("words about the line light the line alone, about the marked day its ring, its figures beside it, its stick and its key, about a guide its line, its crossing and its key, and about the title every point", async ({
  page,
}) => {
  await expect(litOn(page)).toHaveCount(0);

  await wordsOn(page, "your line").hover();
  await expect(litOn(page)).toHaveCount(2);
  await expect(keyOn(page).locator("[data-lit]")).toHaveCount(1);
  await expect(keyOn(page).locator("[data-lit]")).toContainText("Your line");
  await expect(marksOn(page, "line")).toHaveAttribute("data-lit", "true");

  await page.mouse.move(0, 0);
  await expect(litOn(page)).toHaveCount(0);

  await wordsOn(page, "The day you marked").focus();
  await expect(litOn(page)).toHaveCount(4);
  await expect(marksOn(page, "ring")).toHaveAttribute("data-lit", "true");
  await expect(marksOn(page, "marked-words")).toHaveText("(4.0, 12)");
  await expect(marksOn(page, "marked-words")).toHaveAttribute(
    "data-lit",
    "true",
  );
  await expect(marksOn(page, "gap")).toHaveAttribute("data-lit", "true");
  await expect(keyOn(page).locator("[data-lit]")).toHaveText([
    "Day marked (4.0, 12)",
  ]);

  await wordsOn(page, "a frosty morning").focus();
  await expect(litOn(page)).toHaveCount(3);
  await expect(marksOn(page, "guide").and(litOn(page))).toHaveCount(1);
  await expect(marksOn(page, "crossing").and(litOn(page))).toHaveCount(1);
  await expect(keyOn(page).locator("[data-lit]")).toHaveText([
    "A frosty morning: −1.0",
  ]);

  await wordsOn(page, "all ten").focus();
  // The title and the ten dots: the refused morning has none.
  await expect(litOn(page)).toHaveCount(11);
  await expect(marksOn(page, "point").and(litOn(page))).toHaveCount(10);
  await expect(plotOn(page).locator("figcaption [data-lit]")).toHaveText(
    "Ten winter mornings at the cart",
  );

  await wordsOn(page, "the warmest morning").focus();
  await expect(litOn(page)).toHaveCount(1);
  await expect(marksOn(page, "point").last()).toHaveAttribute(
    "data-lit",
    "true",
  );
});

test("a lit line has no outline stretched with the plot: it thickens, with a halo", async ({
  page,
}) => {
  await wordsOn(page, "your line").hover();

  const line = marksOn(page, "line");
  await expect(line).toHaveAttribute("data-lit", "true");
  await expect(line).toHaveCSS("outline-style", "none");
  await expect(strokeOf(page, "line")).toHaveCSS("stroke-width", "4px");
  // The first stroke is the halo, hidden until the line is lit.
  await expect(line.locator("line").first()).toHaveCSS("opacity", "1");
});

test("steering the line moves it and every stick, and moving the day marked moves the ring and marks the figures that changed", async ({
  page,
}) => {
  // Where a figure sits on the plot, in hundredths from its top left, on
  // scales from −2 to 14 degrees across and −2 to 16 hot chocolates up.
  const across = (degrees: number) => ((degrees + 2) / 16) * 100;
  const up = (hotChocolates: number) => 100 - ((hotChocolates + 2) / 18) * 100;
  const endsOf = (stroke: Locator) => () =>
    stroke.evaluate((line) =>
      ["x1", "y1", "x2", "y2"].map((end) =>
        Math.round(Number(line.getAttribute(end)) * 1000),
      ),
    );
  const at = (...hundredths: number[]) =>
    hundredths.map((share) => Math.round(share * 1000));
  const line = strokeOf(page, "line");
  const gap = strokeOf(page, "gap");
  const firstMiss = marksOn(page, "misses").locator("line").first();
  const ring = marksOn(page, "ring");

  // The line between the first morning, at 1 degree, and the last, at 12:
  // 10 − 0.5 × 1 and 10 − 0.5 × 12. Day 3's stick runs from its 12 hot
  // chocolates to the line at 4 degrees, 10 − 0.5 × 4, and the first
  // morning's from its 14 to the line at 1 degree.
  await expect
    .poll(endsOf(line))
    .toEqual(at(across(1), up(9.5), across(12), up(4)));
  await expect
    .poll(endsOf(gap))
    .toEqual(at(across(4), up(12), across(4), up(8)));
  await expect
    .poll(endsOf(firstMiss))
    .toEqual(at(across(1), up(14), across(1), up(9.5)));
  await expect(keyOn(page).locator("[data-changed]")).toHaveCount(0);

  await sliderOn(page, "Slope: hot chocolates per degree").fill("-1.1");
  await sliderOn(page, "Height at 0 degrees").fill("14");

  // 14 − 1.1 × 1, 14 − 1.1 × 12 and 14 − 1.1 × 4.
  await expect
    .poll(endsOf(line))
    .toEqual(at(across(1), up(12.9), across(12), up(0.8)));
  await expect
    .poll(endsOf(gap))
    .toEqual(at(across(4), up(12), across(4), up(9.6)));
  await expect
    .poll(endsOf(firstMiss))
    .toEqual(at(across(1), up(14), across(1), up(12.9)));
  await expect(marksOn(page, "misses").locator("line")).toHaveCount(10);
  await expect(ring).toHaveAttribute("style", /left: 37\.5%/);

  await sliderOn(page, "Day to mark").fill("10");
  await expect(ring).toHaveAttribute("style", /left: 87\.5%/);
  await expect(keyOn(page).getByRole("listitem").nth(1)).toHaveText(
    `Day marked: ${longLabel} (12.0, 1)`,
  );
  await expect(keyOn(page).locator("[data-changed]")).toHaveText([
    `Day marked: ${longLabel} (12.0, 1)`,
  ]);
});

test("steering the line above the plot, or steeply below it, stretches the y scale, so the line, every stick and the marked day's stick are drawn whole", async ({
  page,
}) => {
  const endsOf = (stroke: Locator) => () =>
    stroke.evaluate((line) =>
      ["x1", "y1", "x2", "y2"].map(
        (end) => Math.round(Number(line.getAttribute(end)) * 100) / 100,
      ),
    );
  const across = (degrees: number) =>
    Math.round(((degrees + 2) / 16) * 100 * 100) / 100;

  // At height 18 and slope 0 the line runs at 18 hot chocolates, above the
  // scale's 16: the scale now runs from −2 to 18, so the line is its top.
  await sliderOn(page, "Slope: hot chocolates per degree").fill("0");
  await sliderOn(page, "Height at 0 degrees").fill("18");
  const up = (hotChocolates: number) =>
    Math.round((100 - ((hotChocolates + 2) / 20) * 100) * 100) / 100;

  await expect
    .poll(endsOf(strokeOf(page, "line")))
    .toEqual([across(1), up(18), across(12), up(18)]);
  // Day 1 sold 14, four short of the line; day 3, the day marked, 12.
  await expect
    .poll(endsOf(marksOn(page, "misses").locator("line").first()))
    .toEqual([across(1), up(14), across(1), up(18)]);
  await expect
    .poll(endsOf(strokeOf(page, "gap")))
    .toEqual([across(4), up(12), across(4), up(18)]);
  await expect(keyOn(page).getByRole("listitem").first()).toMatchAriaSnapshot(
    '- listitem: "Your line: its height where x is 0, 18, and its slope, 0"',
  );
  await expect(marksOn(page, "crossing")).toHaveCount(2);

  // At height 6 and slope −2 it falls to −18 at the last morning: every
  // stroke of it stays on the plot, the faint guess beyond the mornings too.
  await sliderOn(page, "Slope: hot chocolates per degree").fill("-2");
  await sliderOn(page, "Height at 0 degrees").fill("6");
  await expect
    .poll(async () => {
      const ends = await marksOn(page, "line")
        .locator("line")
        .evaluateAll((strokes) =>
          strokes.flatMap((line) =>
            ["y1", "y2"].map((end) => Number(line.getAttribute(end))),
          ),
        );
      return ends.every((end) => end >= -1e-6 && end <= 100 + 1e-6);
    })
    .toBe(true);
  await expect
    .poll(endsOf(strokeOf(page, "line")))
    .toEqual([across(1), 35.29, across(12), 100]);
});

/**
 * Marks the plot each time a mark in it starts to fade, so a test can tell a
 * fade from a mark that dims at once.
 */
const markFades = (page: Page) =>
  plotOn(page).evaluate((plot) =>
    plot.addEventListener("transitionrun", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (event.propertyName !== "opacity") return;
      plot.dataset.fades = String(Number(plot.dataset.fades ?? 0) + 1);
    }),
  );

const firstDotOn = (page: Page) => marksOn(page, "point").first();

test("words about the line dim the points with a short fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markFades(page);

  await wordsOn(page, "your line").hover();

  await expect(plotOn(page)).toHaveAttribute("data-fades", /^[1-9]/);
  await expect(firstDotOn(page)).toHaveCSS("opacity", "0.4");
});

test("with reduced motion, words about the line dim the points at once, with no fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markFades(page);

  await wordsOn(page, "your line").hover();

  await expect(firstDotOn(page)).toHaveCSS("opacity", "0.4");
  await expect(plotOn(page)).not.toHaveAttribute("data-fades");
});

/** Each pair of shown boxes that land on one another, by their words. */
const landing = (boxes: { words: string; box: DOMRect }[]) =>
  boxes.flatMap(({ words, box }, at) =>
    boxes
      .slice(at + 1)
      .filter(
        ({ box: other }) =>
          box.left < other.right - 0.5 &&
          box.right > other.left + 0.5 &&
          box.top < other.bottom - 0.5 &&
          box.bottom > other.top + 0.5,
      )
      .map((other) => `${words} / ${other.words}`),
  );

/** The tick figures across the plot, shown, and where each lies. */
const xTicksOn = (page: Page) =>
  plotOn(page)
    .locator('[data-tick="x"]')
    .evaluateAll((ticks) =>
      ticks.map((tick) => ({
        words: tick.textContent ?? "",
        box: tick.getBoundingClientRect().toJSON(),
      })),
    );

test("nothing overflows the pane, at the smallest screen's pane and at a pane 360 pixels wide; no words beside the points land on others or leave the plot, the long label among them; and no tick figures touch", async ({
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

    // Everything drawn, written or in the key; the table for screen readers
    // is clipped to nothing, so where its cells would lie does not count.
    const overflow = await paneOn(page).evaluate((pane) => {
      const frame = pane.getBoundingClientRect();
      const shown = [...pane.querySelectorAll("figure *")].filter(
        (piece) => !piece.closest(".sr-only"),
      );
      const outside = shown.flatMap((piece) => {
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
    expect(overflow, `${width} × ${height}`).toEqual({
      across: 0,
      down: 0,
      outside: [],
    });

    // The words beside the points that are shown: the long label and the
    // marked day's figures, each inside the plot and on its own.
    const beside = await plotOn(page)
      .locator("[data-plot]")
      .evaluate((plot) => {
        const frame = plot.getBoundingClientRect();
        const shown = [
          ...plot.querySelectorAll<HTMLElement>("[data-beside]"),
        ].filter((words) => !words.dataset.crowded);
        return {
          frame: frame.toJSON(),
          shown: shown.map((words) => ({
            words: words.textContent ?? "",
            box: words.getBoundingClientRect().toJSON(),
          })),
        };
      });
    expect(
      beside.shown.map(({ words }) => words),
      `${width} × ${height}`,
    ).toEqual([longLabel, "(4.0, 12)"]);
    for (const { words, box } of beside.shown) {
      expect(
        box.left >= beside.frame.left - 0.5 &&
          box.right <= beside.frame.right + 0.5 &&
          box.top >= beside.frame.top - 0.5 &&
          box.bottom <= beside.frame.bottom + 0.5,
        `${words} inside the plot at ${width} × ${height}`,
      ).toBe(true);
    }
    expect(landing(beside.shown), `${width} × ${height}`).toEqual([]);
    expect(landing(await xTicksOn(page)), `${width} × ${height}`).toEqual([]);
  }
});

test("with the tick figures written large, as a reader's larger text writes them, fewer are written across the plot and none touch", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await expect
    .poll(async () => (await xTicksOn(page)).map(({ words }) => words))
    .toEqual(["0", "5", "10"]);

  await page.addStyleTag({
    content: 'div:has(> [data-tick="x"]) { font-size: 6rem; }',
  });

  await expect
    .poll(async () => (await xTicksOn(page)).map(({ words }) => words))
    .toEqual(["0"]);
  expect(landing(await xTicksOn(page))).toEqual([]);
});
