import { expect, type Page, test } from "@playwright/test";
import { figureRoom } from "@/widgets/blocks/histogram/view";

// Histogram alone, in the stand-in build's gallery of Building blocks: no
// Lesson and no database. Its sample is Statistics for Finance Lesson 18's
// first Widget, Maya's next year in twelve trials, in bins of 500 dollars
// from 12,500 to 21,000, with her base case and trial 1 marked and a band
// where a trial can land. A year off the pitch, a loss of 12,500, lies below
// every bin, and a year dated before today has no figure: presentValue
// refuses it.

const blockOn = (page: Page) => page.locator("#histogram");

/** The frame the size of the Widget pane, at about 1366 × 650. */
const paneOn = (page: Page) =>
  blockOn(page).getByRole("region", { name: "Widget" });

const label =
  "Next year's operating profit: twelve trials and a year off the pitch";
const band =
  "Where a trial can land, from her guess less the stray to her guess plus the stray";

const figureOn = (page: Page) =>
  paneOn(page).getByRole("figure", { name: label });

/** The count in a bin, as a screen reader reads it from the table. */
const countIn = (page: Page, bin: string) =>
  figureOn(page)
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name: bin, exact: true }) })
    .getByRole("cell");

/** Each bin's bar, left to right. */
const barsOn = (page: Page) => figureOn(page).locator("[data-bar]");

const keyOn = (page: Page) => figureOn(page).getByRole("listitem");

const wordsOn = (page: Page, words: string) =>
  blockOn(page).getByRole("button", { name: words, exact: true });

const setTo = (page: Page, amount: string, value: number) =>
  paneOn(page).getByRole("spinbutton", { name: amount }).fill(String(value));

/**
 * Where a marker's line stands on screen now, as a share of the way along
 * the bins: the middle of the line, against the plot it is drawn on.
 */
const placeOfMarker = (page: Page, marker: string) =>
  figureOn(page)
    .locator(`[data-marker="${marker}"]`)
    .evaluate((line) => {
      const plot = line.parentElement?.getBoundingClientRect();
      const at = line.getBoundingClientRect();
      if (!plot) return -1;
      return (at.left + at.width / 2 - plot.left) / plot.width;
    });

const bins = [
  "12,500 to 13,000",
  "13,000 to 13,500",
  "13,500 to 14,000",
  "14,000 to 14,500",
  "14,500 to 15,000",
  "15,000 to 15,500",
  "15,500 to 16,000",
  "16,000 to 16,500",
  "16,500 to 17,000",
  "17,000 to 17,500",
  "17,500 to 18,000",
  "18,000 to 18,500",
  "18,500 to 19,000",
  "19,000 to 19,500",
  "19,500 to 20,000",
  "20,000 to 20,500",
  "20,500 to 21,000",
];

test.beforeEach(async ({ page }) => {
  await page.goto("/blocks#histogram");
  await expect(figureOn(page)).toBeVisible();
});

test("Histogram is a figure named by its label: a screen reader reads each bin's count from a table, then the markers and the band, hears the year below the bins counted in the first, and hears that the year a finance rule refused has no figure", async ({
  page,
}) => {
  const counts = [1, 0, 0, 0, 0, 2, 2, 2, 2, 2, 0, 2, 0, 0, 0, 0, 0];
  // A name with a colon in it is quoted whole, as the snapshot's YAML needs.
  const quoted = (key: string) => `'${key.replaceAll("'", "''")}'`;
  await expect(figureOn(page)).toMatchAriaSnapshot(`
    - ${quoted(`figure "${label}"`)}:
      - text: "${label}"
      - ${quoted(`table "${label}: how many in each bin"`)}:
        - caption: "${label}: how many in each bin"
        - rowgroup:
          - row:
            - columnheader "Bin"
            - columnheader "Years"
        - rowgroup:
${bins
  .map(
    (bin, at) => `          - row:
            - rowheader "${bin}"
            - cell "${counts[at]}"`,
  )
  .join("\n")}
      - list:
        - listitem: Base case 16,620
        - listitem: Trial 1 18,180
        - listitem: "${band}: 14,540 to 18,700"
      - paragraph: 1 value below 12,500 is counted in the first bin.
      - paragraph: 1 value has no figure, as a finance rule refused the amounts it was given, and is not counted.
  `);

  // The bars, lines and band are drawn for the eye alone.
  const drawing = figureOn(page).locator('[aria-hidden="true"]').first();
  await expect(drawing.locator("[data-bar]")).toHaveCount(17);
  await expect(drawing.locator("[data-marker]")).toHaveCount(2);
  await expect(drawing.locator("[data-band]")).toHaveCount(1);
});

test("the bars stand by their counts, the tallest at the top, and an empty bin has no bar", async ({
  page,
}) => {
  const heights = await barsOn(page).evaluateAll((bars) =>
    bars.map((bar) =>
      bar instanceof HTMLElement && bar.parentElement
        ? Math.round((bar.offsetHeight / bar.parentElement.clientHeight) * 100)
        : -1,
    ),
  );

  expect(heights).toEqual([
    50, 0, 0, 0, 0, 100, 100, 100, 100, 100, 0, 100, 0, 0, 0, 0, 0,
  ]);
});

test("words about a marker light its line and its figure, words about a bin its bar, words about the band the band and its name, and words about one of its ends that edge and its figure", async ({
  page,
}) => {
  const lit = figureOn(page).locator("[data-lit]");
  await expect(lit).toHaveCount(0);

  await wordsOn(page, "Her base case").hover();
  await expect(lit).toHaveCount(2);
  await expect(
    figureOn(page).locator('[data-marker="Base case"]'),
  ).toHaveAttribute("data-lit", "true");
  await expect(lit.last()).toHaveText("Base case 16,620");

  await wordsOn(page, "Two of the twelve").focus();
  await expect(lit).toHaveCount(1);
  await expect(barsOn(page).nth(8)).toHaveAttribute("data-lit", "true");
  await expect(lit).toHaveText(["2"]);

  await wordsOn(page, "the year off the pitch").focus();
  await expect(barsOn(page).first()).toHaveAttribute("data-lit", "true");
  await expect(lit).toHaveCount(1);

  await wordsOn(page, "in this band").focus();
  await expect(lit).toHaveCount(2);
  await expect(figureOn(page).locator("[data-band]")).toHaveAttribute(
    "data-lit",
    "true",
  );
  await expect(lit.last()).toHaveText(band);

  await wordsOn(page, "no lower than this").focus();
  await expect(lit).toHaveCount(2);
  await expect(figureOn(page).locator('[data-band-end="low"]')).toHaveAttribute(
    "data-lit",
    "true",
  );
  await expect(lit.last()).toHaveText("14,540");

  await wordsOn(page, "no higher than this").focus();
  await expect(lit).toHaveCount(2);
  await expect(
    figureOn(page).locator('[data-band-end="high"]'),
  ).toHaveAttribute("data-lit", "true");
  await expect(lit.last()).toHaveText("18,700");

  await wordsOn(page, "no higher than this").blur();
  await expect(lit).toHaveCount(0);
});

test("moving the guess moves the base case, trial 1 and the band, and counts the trials again, marking the counts that changed", async ({
  page,
}) => {
  await expect(figureOn(page).locator("[data-changed]")).toHaveCount(0);
  expect(await placeOfMarker(page, "Base case")).toBeCloseTo(4120 / 8500, 2);

  await setTo(page, "Maya's best guess for growth", 20);

  await expect(keyOn(page)).toHaveText([
    "Base case 18,700",
    "Trial 1 20,260",
    `${band}: 16,620 to 20,780`,
  ]);
  const after = [1, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 0, 1, 1];
  for (const [at, bin] of bins.entries())
    await expect(countIn(page, bin), bin).toHaveText(String(after[at]));
  await expect
    .poll(() => placeOfMarker(page, "Base case"))
    .toBeCloseTo(6200 / 8500, 2);

  // Bins 5 to 8 emptied, and 10, 12, 13, 15 and 16 filled; the first kept
  // its year off the pitch, and 9 and 11 kept two each. An empty bin writes
  // no count.
  await expect(figureOn(page).locator("[data-changed]")).toHaveText([
    "2",
    "2",
    "2",
    "1",
    "1",
  ]);
});

test("with no stray every trial is the base case: one bar holds all twelve, the two markers stand together, and the band closes to a line", async ({
  page,
}) => {
  await setTo(page, "How far growth could stray either way", 0);

  for (const bin of bins)
    await expect(countIn(page, bin), bin).toHaveText(
      bin === "16,500 to 17,000" ? "12" : bin === bins[0] ? "1" : "0",
    );
  await expect(keyOn(page)).toHaveText([
    "Base case 16,620",
    "Trial 1 16,620",
    `${band}: 16,620 to 16,620`,
  ]);
  await expect
    .poll(() => placeOfMarker(page, "Trial 1"))
    .toBeCloseTo(await placeOfMarker(page, "Base case"), 3);
  const closed = figureOn(page).locator("[data-band]");
  await expect(closed).toBeAttached();
  expect(
    await closed.evaluate((shade) => shade.getBoundingClientRect().width),
  ).toBeGreaterThan(0);
});

/**
 * Marks the figure each time a bar or mark starts to move, so a test can tell
 * movement from a picture that changes at once.
 */
const markMoves = (page: Page) =>
  figureOn(page).evaluate((figure) =>
    figure.addEventListener("transitionrun", (event) => {
      if (!(event instanceof TransitionEvent)) return;
      if (!["height", "left", "width"].includes(event.propertyName)) return;
      figure.dataset.moves = String(Number(figure.dataset.moves ?? 0) + 1);
    }),
  );

test("when the figures move, the bars grow and the marks slide to their places", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await markMoves(page);

  await setTo(page, "Maya's best guess for growth", 20);

  await expect(figureOn(page)).toHaveAttribute("data-moves", /^[1-9]/);
});

test("with reduced motion, the bars and marks stand at their new places at once, with no movement", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await markMoves(page);

  await setTo(page, "Maya's best guess for growth", 20);

  await expect(countIn(page, "18,500 to 19,000")).toHaveText("2");
  expect(await placeOfMarker(page, "Base case")).toBeCloseTo(6200 / 8500, 2);
  await expect(figureOn(page)).not.toHaveAttribute("data-moves");
});

test("nothing overflows the pane, at the smallest screen's pane and at a pane 360 pixels wide: the scale writes fewer edges, and long names wrap rather than being cut", async ({
  page,
}) => {
  for (const [width, height, edges] of [
    [
      1366,
      650,
      [
        "12,500",
        "13,500",
        "14,500",
        "15,500",
        "16,500",
        "17,500",
        "18,500",
        "19,500",
        "21,000",
      ],
    ],
    [360, 740, ["12,500", "15,000", "17,500", "21,000"]],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => paneOn(page).evaluate((pane) => pane.clientWidth))
      .toBeLessThanOrEqual(width);

    await expect(figureOn(page).locator("[data-edge]:visible")).toHaveText(
      edges,
    );

    // Everything drawn: the table for screen readers is clipped to nothing.
    const overflow = await paneOn(page).evaluate((pane) => {
      const frame = pane.getBoundingClientRect();
      const figure = pane.querySelector("figure");
      const outside = [...(figure?.querySelectorAll("*") ?? [])].flatMap(
        (piece) => {
          if (piece.closest("table")) return [];
          const at = piece.getBoundingClientRect();
          if (at.width === 0 && at.height === 0) return [];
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

    for (const [shown, name] of [
      [figureOn(page).locator("figcaption"), label],
      [keyOn(page).last(), `${band}: 14,540 to 18,700`],
    ] as const) {
      await expect(shown).toHaveText(name);
      const cut = await shown.evaluate(
        (piece) => piece.scrollWidth > piece.clientWidth,
      );
      expect(cut, `${name} at ${width} × ${height}`).toBe(false);
    }
  }
});

/**
 * The edge figures the scale writes now, left to right: each one's box
 * against the plot, and its figure.
 */
const edgesWrittenOn = (page: Page) =>
  figureOn(page)
    .locator("[data-edge]:visible")
    .evaluateAll((edges) =>
      edges.map((edge) => {
        const plot = edge.parentElement?.getBoundingClientRect();
        const at = edge.getBoundingClientRect();
        return {
          figure: edge.textContent ?? "",
          left: at.left - (plot?.left ?? 0),
          right: at.right - (plot?.left ?? 0),
          plot: plot?.width ?? 0,
        };
      }),
    );

test("at every width of the pane, from the narrowest to the widest, the scale writes edge figures that stand apart and inside the bins, the first and last always", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);
  for (let width = 300; width <= 720; width += 15) {
    await paneOn(page).evaluate((pane, wide) => {
      pane.style.width = `${wide}px`;
    }, width);

    const edges = await edgesWrittenOn(page);
    expect(edges.at(0)?.figure, `${width} px`).toBe("12,500");
    expect(edges.at(-1)?.figure, `${width} px`).toBe("21,000");
    expect(edges[0].left).toBeGreaterThanOrEqual(-0.5);
    expect(edges.at(-1)?.right).toBeLessThanOrEqual(edges[0].plot + 0.5);
    for (const [place, written] of edges.entries()) {
      if (place === 0) continue;
      expect(
        written.left - edges[place - 1].right,
        `${edges[place - 1].figure} and ${written.figure} at ${width} px`,
      ).toBeGreaterThan(2);
    }
  }
});

test("the room the scale gives an edge figure is never less than Inter draws it, whatever its digits, signs and decimals", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);
  const figures = [
    "12,500",
    "21,000.00",
    "−100.00%",
    "−12,512.5",
    "888,888.8888",
    "0.125",
    "10.0%",
  ];

  const drawn = await figureOn(page)
    .locator('[data-edge="0"]')
    .evaluate((edge, all) => {
      const sizes = all.map((figure) => {
        const copy = edge.cloneNode() as HTMLElement;
        copy.textContent = figure;
        copy.style.display = "block";
        edge.parentElement?.append(copy);
        const ems =
          copy.getBoundingClientRect().width /
          Number.parseFloat(getComputedStyle(copy).fontSize);
        copy.remove();
        return ems;
      });
      return sizes;
    }, figures);

  for (const [place, figure] of figures.entries())
    expect(drawn[place], figure).toBeLessThanOrEqual(figureRoom(figure));
});
