import { expect, type Page, test } from "@playwright/test";

// BellCurve alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is Statistics for Finance Lesson 16's
// share of up days a coin-toss market would give, at 100 days: centred on
// 50% with a standard error the Student sets, luck's range shaded, the rest
// outside it under a long name, and markers at the share seen and at each end
// of luck's range. The Student can take the standard error to zero and push
// the share seen past either end of the scale. Beneath it, a second curve's
// finance rule refuses where its shading starts, its share and its marker.

const blockOn = (page: Page) => page.locator("#bell-curve");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const label = "Share of up days a coin-toss market would give";

const curveOn = (page: Page) =>
  paneOn(page).getByRole("figure", { name: label });

/** The table a screen reader reads the curve's figures from. */
const tableOn = (page: Page) => curveOn(page).getByRole("table");

/** A row of the table, by the name that heads it. */
const rowOn = (page: Page, name: string) =>
  tableOn(page)
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name, exact: true }) });

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const set = (page: Page, slider: string, value: number) =>
  paneOn(page).getByRole("spinbutton", { name: slider }).fill(String(value));

const standardError = "Standard error (5 at 100 days)";
const upDaysSeen = "Up days seen, as a share of days";

const longName =
  "Beyond luck's range, where a share this far from 50% would be rare from luck alone";

/** The span of the shaded share across the plot, in pixels from its left edge. */
const shadedSpan = (page: Page) =>
  curveOn(page)
    .locator("svg path[fill='var(--tone-royal)']")
    .evaluate((shaded) => {
      const plot = shaded.closest("svg")?.getBoundingClientRect();
      const at = shaded.getBoundingClientRect();
      return [
        Math.round(at.left - (plot?.left ?? 0)),
        Math.round(at.right - (plot?.left ?? 0)),
      ];
    });

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#bell-curve");
  await expect(curveOn(page)).toBeVisible();
});

test("BellCurve is a figure named by its label, and a screen reader hears its curve, its shares and its markers from a table, not the drawing", async ({
  page,
}) => {
  await expect(tableOn(page)).toMatchAriaSnapshot(`
    - 'table "${label}: a normal curve around 50.0% with a spread of 5.0%, on a scale from 35.0% to 65.0%."':
      - caption: "${label}: a normal curve around 50.0% with a spread of 5.0%, on a scale from 35.0% to 65.0%."
      - rowgroup:
        - row:
          - columnheader "Figure"
          - columnheader "Amount"
          - columnheader "On the curve"
      - rowgroup:
        - row:
          - rowheader "Luck's range, about 95%"
          - cell "95.45%"
          - cell "the share of the curve shaded, from 40.0% to 60.0%"
        - row:
          - rowheader "${longName}"
          - cell "4.55%"
          - cell "the share of the curve outside the shading"
        - row:
          - rowheader "Up days seen"
          - cell "56.0%"
          - cell "a marker"
        - row:
          - rowheader "Luck's range, low end"
          - cell "40.0%"
          - cell "a marker"
        - row:
          - rowheader "Luck's range, high end"
          - cell "60.0%"
          - cell "a marker"
  `);

  // The drawing and its key are for the eye: a screen reader hears the
  // figure's name and its table, once each.
  await expect(curveOn(page)).toMatchAriaSnapshot(`
    - figure "${label}":
      - text: ${label}
      - table
  `);
  await expect(curveOn(page).getByRole("listitem")).toHaveCount(0);
  await expect(curveOn(page).getByRole("img")).toHaveCount(0);
  await expect(curveOn(page).locator("li")).toHaveCount(5);
});

test("words about a marker light its line, which thickens since SVG has no outline, and its figure in the key; words about a share light its shading, stroked in ink", async ({
  page,
}) => {
  const lit = curveOn(page).locator("[data-lit]");
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "The 56% seen").hover();
  await expect(curveOn(page).locator("li[data-lit]")).toHaveText([
    "Up days seen56.0%",
  ]);
  const line = curveOn(page).locator("svg line[data-lit]");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveCSS("stroke-width", "4.5px");

  await page.mouse.move(0, 0);
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "luck's range").focus();
  await expect(curveOn(page).locator("li[data-lit]")).toHaveText([
    "Luck's range, about 95%95.45%",
  ]);
  const shading = curveOn(page).locator("svg path[data-lit]");
  await expect(shading).toHaveCount(1);
  await expect(shading).toHaveCSS("stroke", "rgb(237, 240, 247)");
});

test("moving the standard error moves luck's range and its markers, keeps its shares, and marks the figures that changed", async ({
  page,
}) => {
  await expect(curveOn(page).locator("[data-changed]")).toHaveCount(0);
  const before = await shadedSpan(page);

  await set(page, standardError, 6);

  await expect(
    rowOn(page, "Luck's range, low end").getByRole("cell"),
  ).toHaveText(["38.0%", "a marker"]);
  await expect(
    rowOn(page, "Luck's range, high end").getByRole("cell"),
  ).toHaveText(["62.0%", "a marker"]);
  await expect(
    rowOn(page, "Luck's range, about 95%").getByRole("cell"),
  ).toHaveText([
    "95.45%",
    "the share of the curve shaded, from 38.0% to 62.0%",
  ]);
  await expect(curveOn(page).locator("[data-changed]")).toHaveText([
    "38.0%",
    "62.0%",
  ]);
  await expect(tableOn(page)).toHaveAccessibleName(
    `${label}: a normal curve around 50.0% with a spread of 6.0%, on a scale from 35.0% to 65.0%.`,
  );

  // Wider, the shaded share reaches further either way across the plot.
  const after = await shadedSpan(page);
  expect(after[0]).toBeLessThan(before[0]);
  expect(after[1]).toBeGreaterThan(before[1]);
});

test("with a standard error of zero, where every day would be the same, it draws no curve and says why, to the eye and to a screen reader, and its markers still stand", async ({
  page,
}) => {
  await set(page, standardError, 0);

  const why =
    "No curve: its spread is zero or less, so it has no width to draw.";
  await expect(curveOn(page).getByText(why, { exact: true })).toBeVisible();
  await expect(tableOn(page)).toHaveAccessibleName(
    `${label}: ${why} Its scale runs from 35.0% to 65.0%.`,
  );
  await expect(curveOn(page).locator("svg path")).toHaveCount(0);
  await expect(curveOn(page).locator("svg line[data-amount]")).toHaveCount(3);
  await expect(
    rowOn(page, "Luck's range, low end").getByRole("cell"),
  ).toHaveText(["50.0%", "a marker"]);

  // Back above zero, the curve returns.
  await set(page, standardError, 2.5);
  await expect(curveOn(page).getByText(why, { exact: true })).toHaveCount(0);
  await expect(curveOn(page).locator("svg path")).toHaveCount(3);
});

test("pushed past the scale's end, the share seen becomes an arrow at that edge with its figure, and a screen reader hears it is off the scale; at a wide standard error the shading is clipped to the scale", async ({
  page,
}) => {
  await set(page, upDaysSeen, 30);

  const arrow = curveOn(page).getByText("← 30.0%", { exact: true });
  await expect(arrow).toBeVisible();
  await expect(rowOn(page, "Up days seen").getByRole("cell")).toHaveText([
    "30.0%",
    "a marker, off the scale to the left",
  ]);
  await expect(curveOn(page).locator("svg line[data-amount]")).toHaveCount(2);

  // The arrow sits at the plot's left edge, inside the pane.
  const [plot, at] = await Promise.all([
    curveOn(page).locator("svg").boundingBox(),
    arrow.boundingBox(),
  ]);
  expect(Math.abs((at?.x ?? 0) - (plot?.x ?? 0))).toBeLessThan(1);

  // Words about it light the arrow.
  await wordsOn(page, "The 56% seen").hover();
  await expect(arrow).toHaveAttribute("data-lit", "true");
  await page.mouse.move(0, 0);

  await set(page, upDaysSeen, 75);
  await expect(
    curveOn(page).getByText("75.0% →", { exact: true }),
  ).toBeVisible();
  await expect(rowOn(page, "Up days seen").getByRole("cell")).toHaveText([
    "75.0%",
    "a marker, off the scale to the right",
  ]);

  // Luck's range at a standard error of 10 runs from 30% to 70%, past both
  // ends of a scale from 35% to 65%: the shading fills the plot, no further.
  await set(page, standardError, 10);
  const width = await curveOn(page)
    .locator("svg")
    .evaluate((plot) => Math.round(plot.getBoundingClientRect().width));
  await expect.poll(() => shadedSpan(page)).toEqual([0, width]);

  // Its ends are then off the scale too. Each arrow takes a line of its own,
  // whichever edge it stands at, so in a narrow plot, as when two curves
  // share a row, an arrow at the left never runs into one at the right.
  const arrows = curveOn(page).getByText(/^← |→$/);
  await expect(arrows).toHaveText(["75.0% →", "← 30.0%", "70.0% →"]);
  const lines = await arrows.evaluateAll((all) =>
    all.map((arrow) => {
      const at = arrow.getBoundingClientRect();
      return { top: at.top, bottom: at.bottom };
    }),
  );
  for (const [place, line] of lines.entries()) {
    if (place === 0) continue;
    expect(line.top).toBeGreaterThanOrEqual(lines[place - 1].bottom - 0.5);
  }
});

const refusedLabel = "Figures dated before today";
const refusedOn = (page: Page) =>
  paneOn(page).getByRole("figure", { name: refusedLabel });

test("where a finance rule refuses where the shading starts, the curve stands with no shading rather than shading to the scale's end as an end left out would, and a refused share or marker is a dash a screen reader hears as no figure", async ({
  page,
}) => {
  const refused = refusedOn(page);
  const noFigure = "no figure: its finance rule refused these amounts";
  await expect(refused.getByRole("table")).toMatchAriaSnapshot(`
    - 'table "${refusedLabel}: a normal curve around 50% with a spread of 5%, on a scale from 35% to 65%."':
      - caption: "${refusedLabel}: a normal curve around 50% with a spread of 5%, on a scale from 35% to 65%."
      - rowgroup:
        - row:
          - columnheader "Figure"
          - columnheader "Amount"
          - columnheader "On the curve"
      - rowgroup:
        - row:
          - rowheader "Above a refused end"
          - 'cell "${noFigure}"'
          - cell "the share of the curve shaded, though its finance rule refused where the shading lies, so none is drawn"
        - row:
          - rowheader "A marker dated before today"
          - 'cell "${noFigure}"'
          - cell "a marker"
  `);

  // The curve is drawn, but no shading: its shading is open to the right,
  // and a refused start read as one left out would shade the whole curve.
  await expect(refused.locator("svg path[fill='none']")).toHaveCount(1);
  await expect(
    refused.locator("svg path[fill='var(--tone-royal)']"),
  ).toHaveCount(0);

  // The refused marker stands nowhere: no line and no arrow.
  await expect(refused.locator("svg line[data-amount]")).toHaveCount(0);
  await expect(refused.getByText(/^← |→$/)).toHaveCount(0);

  // On screen each refused figure is only a dash.
  await expect(refused.locator("li")).toHaveText([
    "Above a refused end—",
    "A marker dated before today—",
  ]);
});

/**
 * Marks the curve each time a figure in it starts to fade, so a test can
 * tell a fade from a figure that dims at once.
 */
const markFades = (page: Page) =>
  curveOn(page).evaluate((curve) =>
    curve.addEventListener("transitionrun", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (event.propertyName !== "opacity") return;
      if (!(curve instanceof HTMLElement)) return;
      curve.dataset.fades = String(Number(curve.dataset.fades ?? 0) + 1);
    }),
  );

const keyOf = (page: Page, name: string) =>
  curveOn(page).locator("li").filter({ hasText: name });

test("words about one figure dim the others with a short fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markFades(page);

  await wordsOn(page, "The 56% seen").hover();

  await expect(curveOn(page)).toHaveAttribute("data-fades", /^[1-9]/);
  await expect(keyOf(page, "Luck's range, low end")).toHaveCSS(
    "opacity",
    "0.4",
  );
});

test("with reduced motion, words about one figure dim the others at once, with no fade", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markFades(page);

  await wordsOn(page, "The 56% seen").hover();

  await expect(keyOf(page, "Luck's range, low end")).toHaveCSS(
    "opacity",
    "0.4",
  );
  await expect(curveOn(page)).not.toHaveAttribute("data-fades");
});

test("nothing overflows the pane, at the smallest screen's pane and at a pane 360 pixels wide; the long name wraps rather than being cut, and at the smallest screen the curve keeps to about four of the pane's ten rows", async ({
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
      const outside = [
        ...pane.querySelectorAll("figure *:not(table, table *)"),
      ].flatMap((piece) => {
        const at = piece.getBoundingClientRect();
        return at.left < frame.left - 0.5 || at.right > frame.right + 0.5
          ? [piece.textContent || piece.tagName]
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

    const name = keyOf(page, longName);
    await expect(name).toHaveText(`${longName}4.55%`);
    const cut = await name.evaluate((key) => key.scrollWidth > key.clientWidth);
    expect(cut, `${width} × ${height}`).toBe(false);
  }

  // At about 1366 × 650 the pane holds ten rows of about 50 pixels each,
  // gaps and all: the curve, its key and its scale keep within four.
  await page.setViewportSize({ width: 1366, height: 650 });
  const tall = await curveOn(page).evaluate(
    (curve) => curve.getBoundingClientRect().height,
  );
  expect(tall).toBeLessThanOrEqual(200);
});
