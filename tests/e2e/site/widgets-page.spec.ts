import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { shared } from "../../../src/site/content/shared";
import { widgetsPage } from "../../../src/site/content/widgets";
import { sampleOrder } from "../../../src/site/sections/widgets/samples";
import { settle } from "./visit";

// The Widgets page as the Ledger spec draws it (docs/design-spec.md §9.3):
// the opening and its list of seven, the index bar that keeps the visitor's
// place, each sample's words beside its stage, the space between samples,
// and the instruction at the grip clear of the totals.

const laptop = { width: 1180, height: 820 };
const phone = { width: 390, height: 844 };

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("not on screen");
  return box;
}

function overlap(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

/** A sample on the page: its section, named by its h2. */
function sampleNamed(page: Page, name: string): Locator {
  return page.getByRole("region", { name, exact: true });
}

/** Scrolls a sample to the top of the window, as a jump to it would. */
async function scrollTo(section: Locator) {
  await section.evaluate((element) => element.scrollIntoView());
  await section
    .page()
    .evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
}

/** The ink and quiet ink the page is drawn in, as computed colours. */
async function inks(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    document.body.append(probe);
    const colour = (value: string) => {
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    const found = {
      ink: colour("var(--color-ink)"),
      quiet: colour("var(--color-ink-quiet)"),
      line: colour("var(--color-line)"),
    };
    probe.remove();
    return found;
  });
}

const bar = (page: Page) => page.locator("[data-index-bar]");

/** The tag every stage carries: the first word of the Sample sentence. */
const sampleTag = shared.sampleLabel.slice(0, shared.sampleLabel.indexOf("."));

test.describe("the opening, 1180 wide", () => {
  test.use({ viewport: laptop });

  test("puts the h1 and lead on the left, and the seven samples on the split line as ruled rows, each a link", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const main = await boxOf(page.locator("main"));
    const splitLine = main.x + main.width * 0.48;

    const h1 = await boxOf(page.getByRole("heading", { level: 1 }));
    const lead = await boxOf(page.getByText(widgetsPage.lead));
    expect(h1.x + h1.width).toBeLessThan(splitLine);
    expect(lead.x + lead.width).toBeLessThan(splitLine);

    const list = page.getByRole("navigation", {
      name: widgetsPage.anchorsName,
    });
    const rows = list.getByRole("listitem");
    await expect(rows).toHaveCount(7);
    const { line } = await inks(page);
    for (const [index, { key, anchor }] of sampleOrder.entries()) {
      const row = rows.nth(index);
      const box = await boxOf(row);
      expect(Math.abs(box.x - splitLine)).toBeLessThan(1);
      expect(box.height).toBeGreaterThanOrEqual(44);
      if (index > 0) {
        await expect(row).toHaveCSS("border-top", `1px solid ${line}`);
      }
      await expect(row.getByRole("link")).toHaveAccessibleName(
        widgetsPage[key].name,
      );
      await expect(row.getByRole("link")).toHaveAttribute("href", `#${anchor}`);
    }
  });

  test("a row is one link from end to end", async ({ page }) => {
    await page.goto("/widgets");
    await settle(page);
    const row = page
      .getByRole("navigation", { name: widgetsPage.anchorsName })
      .getByRole("listitem")
      .nth(5);
    const box = await boxOf(row);
    await page.mouse.click(box.x + box.width - 8, box.y + box.height / 2);
    await expect(page).toHaveURL(new RegExp(`#${sampleOrder[5].anchor}$`));
  });
});

test.describe("the index bar, 1180 wide", () => {
  test.use({ viewport: laptop });

  test("stays out of sight while the opening is in view", async ({ page }) => {
    await page.goto("/widgets");
    await settle(page);
    await expect(bar(page)).toHaveCount(1);
    await expect(bar(page)).toBeHidden();
  });

  test("once the opening has scrolled away, sticks under the header as a labelled nav, the sample in view marked as the current location", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const header = await boxOf(page.getByRole("banner"));
    const nav = page.getByRole("navigation", {
      name: widgetsPage.h1,
      exact: true,
    });

    for (const { key } of sampleOrder) {
      const name = widgetsPage[key].name;
      await scrollTo(sampleNamed(page, name));
      await expect(nav).toBeVisible();
      expect((await boxOf(nav)).y).toBe(header.y + header.height);
      const current = nav.locator('[aria-current="location"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(name);
      await expect(current).toHaveAttribute("href", /^#/);
    }
  });

  test("draws the sample in view in ink with a 2px bar, the rest in quiet ink", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const [, second] = sampleOrder;
    await scrollTo(sampleNamed(page, widgetsPage[second.key].name));
    const { ink, quiet } = await inks(page);
    const links = bar(page).getByRole("link");
    const current = links.nth(1);
    await expect(current).toHaveAttribute("aria-current", "location");
    await expect(current).toHaveCSS("color", ink);
    expect(
      await current.evaluate(
        (link) => getComputedStyle(link, "::after").borderBottomWidth,
      ),
    ).toBe("2px");
    await expect(links.nth(0)).toHaveCSS("color", quiet);
    await expect(links.nth(2)).toHaveCSS("color", quiet);
  });

  test("learns which sample is in view from IntersectionObservers on the rows, not from the scroll", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const seen: string[] = [];
      let scrollListeners = 0;
      Object.assign(window, { seen, scrollListeners: () => scrollListeners });
      const Native = window.IntersectionObserver;
      window.IntersectionObserver = class extends Native {
        observe(target: Element) {
          seen.push(target.id);
          super.observe(target);
        }
      };
      const add = window.addEventListener;
      window.addEventListener = function (
        this: Window,
        ...args: Parameters<typeof add>
      ) {
        if (args[0] === "scroll") scrollListeners += 1;
        return add.apply(this, args);
      } as typeof add;
    });
    await page.goto("/widgets");
    await settle(page);
    // The rows are watched once the page has woken up in the browser.
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { seen: string[] }).seen),
      )
      .toEqual(expect.arrayContaining(sampleOrder.map(({ anchor }) => anchor)));
    expect(
      await page.evaluate(() =>
        (
          window as unknown as { scrollListeners: () => number }
        ).scrollListeners(),
      ),
    ).toBe(0);
  });

  test("a jump from the bar lands the sample clear of it, and marks it", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const [first] = sampleOrder;
    await scrollTo(sampleNamed(page, widgetsPage[first.key].name));
    await expect(bar(page)).toBeVisible();
    const target = sampleOrder[5];
    const name = widgetsPage[target.key].name;
    await bar(page).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`#${target.anchor}$`));
    const under = await boxOf(bar(page));
    const heading = page.getByRole("heading", { level: 2, name, exact: true });
    await expect
      .poll(async () => (await boxOf(heading)).y)
      .toBeGreaterThanOrEqual(under.y + under.height);
    await expect(bar(page).locator('[aria-current="location"]')).toHaveText(
      name,
    );
  });

  test("moving focus along it leaves the page where it is", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    await scrollTo(sampleNamed(page, widgetsPage.balanceSheet.name));
    await expect(bar(page)).toBeVisible();
    const scrolled = await page.evaluate(() => window.scrollY);
    const links = bar(page).getByRole("link");
    await links.nth(2).focus();
    await page.keyboard.press("Tab");
    await expect(links.nth(3)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(links.nth(2)).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
    await expect(bar(page)).toBeVisible();
  });

  test("fits its seven names on a 64rem page, and the page does not scroll sideways", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 820 });
    await page.goto("/widgets");
    await settle(page);
    await scrollTo(sampleNamed(page, widgetsPage.twoMachines.name));
    await expect(bar(page)).toBeVisible();
    const room = await bar(page).evaluate((nav) => {
      const end =
        nav.getBoundingClientRect().right -
        Number.parseFloat(getComputedStyle(nav).paddingRight);
      const names = nav.querySelector("li:last-child")?.getBoundingClientRect();
      return {
        spare: end - (names?.right ?? Number.POSITIVE_INFINITY),
        sideways:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      };
    });
    expect(room.spare).toBeGreaterThanOrEqual(0);
    expect(room.sideways).toBe(0);
  });

  test("at the foot of a window too tall to bring the last sample up to the bar, marks the last", async ({
    page,
  }) => {
    await page.setViewportSize({ width: laptop.width, height: 2400 });
    await page.goto("/widgets");
    await settle(page);
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const last = widgetsPage.linked.name;
    const under = await boxOf(bar(page));
    // The last sample starts well below the bar, wholly in view.
    expect((await boxOf(sampleNamed(page, last))).y).toBeGreaterThan(
      under.y + under.height,
    );
    await expect(bar(page).locator('[aria-current="location"]')).toHaveText(
      last,
    );
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`on a ${colorScheme} device`, () => {
      test.use({ colorScheme });

      test("passes axe while it shows", async ({ page }) => {
        await page.goto("/widgets");
        await settle(page);
        await scrollTo(sampleNamed(page, widgetsPage.saleSplit.name));
        await expect(bar(page)).toBeVisible();
        const results = await new AxeBuilder({ page })
          .withTags([
            "wcag2a",
            "wcag2aa",
            "wcag21a",
            "wcag21aa",
            "wcag22a",
            "wcag22aa",
          ])
          .analyze();
        expect(
          results.violations.flatMap((violation) =>
            violation.nodes.map(
              (node) => `${violation.id}: ${node.target.join(" ")}`,
            ),
          ),
        ).toEqual([]);
      });
    });
  }
});

test.describe("on a phone, 390 wide", () => {
  test.use({ viewport: phone });

  test("there is no index bar, and nothing sticks", async ({ page }) => {
    await page.goto("/widgets");
    await settle(page);
    const section = sampleNamed(page, widgetsPage.saleSplit.name);
    await scrollTo(section);
    await expect(bar(page)).toHaveCount(1);
    await expect(bar(page)).toBeHidden();
    await expect(section.locator("[data-sticky]")).toHaveCSS(
      "position",
      "static",
    );
  });

  test("the payment split's line that answers keeps its room as it grows to say Maya gets nothing", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const section = sampleNamed(page, widgetsPage.saleSplit.name);
    await scrollTo(section);
    const answer = section.getByRole("status");
    const before = (await boxOf(answer)).height;
    await section.getByRole("slider").focus();
    await page.keyboard.press("Home");
    await expect(answer).toContainText(
      widgetsPage.saleSplit.resultNothing.split(". ")[1],
    );
    expect((await boxOf(answer)).height).toBe(before);
  });
});

test.describe("each sample, 1180 wide", () => {
  test.use({ viewport: laptop });

  test("sets its name, sentence and any caveat in the serif, and keeps them in view beside its stage under the bar", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const header = await boxOf(page.getByRole("banner"));
    const serif = /Source Serif 4/;
    for (const { key } of sampleOrder) {
      const t = widgetsPage[key];
      const section = sampleNamed(page, t.name);
      await scrollTo(section);
      const words = section.locator("[data-sticky]");
      await expect(words).toHaveAttribute("data-fits", "");
      // The stage scrolls on past the words, which stop under the bar.
      await page.mouse.wheel(0, 240);
      await expect
        .poll(async () => (await boxOf(words)).y)
        .toBe(header.y + header.height + 44 + 24);
      const stage = await boxOf(section.locator("[data-stage]"));
      expect(stage.y).toBeLessThan((await boxOf(words)).y);

      await expect(
        words.getByRole("heading", { level: 2, name: t.name, exact: true }),
      ).toHaveCSS("font-family", serif);
      await expect(words.getByText(t.sentence)).toHaveCSS("font-family", serif);
    }
    const caveat = sampleNamed(page, widgetsPage.costOrEstimate.name).getByText(
      widgetsPage.costOrEstimate.idea,
    );
    await expect(caveat).toHaveCSS("font-family", serif);
    await expect(caveat).toHaveCSS("color", (await inks(page)).quiet);
  });

  test("carries the Sample tag alone and Reset on its stage, the line that answers inside the Widget, and points at the opening's sentence", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    await expect(page.getByText(widgetsPage.runsHere)).toBeVisible();
    for (const { key } of sampleOrder) {
      const section = sampleNamed(page, widgetsPage[key].name);
      await expect(section).toHaveAccessibleDescription(widgetsPage.runsHere);
      const stage = section.locator("[data-stage]");
      const tag = stage.getByText(sampleTag, { exact: true });
      await expect(tag).toHaveCSS("border-top-style", "dashed");
      await expect(
        stage.getByRole("button", { name: widgetsPage.reset, exact: true }),
      ).toHaveCount(1);
      await expect(section.getByRole("status")).toHaveCount(1);
      await expect(section.getByRole("figure").getByRole("status")).toHaveCount(
        1,
      );
    }
  });

  test("samples sit 6rem apart, and the first as far under the opening", async ({
    page,
  }) => {
    await page.goto("/widgets");
    await settle(page);
    const bottomOf = (box: Box) => box.y + box.height;
    // From the top of the page: where the opening ends, then each sample.
    let end = Math.max(
      bottomOf(
        await boxOf(
          page.getByRole("navigation", { name: widgetsPage.anchorsName }),
        ),
      ),
      bottomOf(await boxOf(page.getByText(widgetsPage.runsHere))),
    );
    for (const { key } of sampleOrder) {
      const section = sampleNamed(page, widgetsPage[key].name);
      await scrollTo(section);
      const scrolled = await page.evaluate(() => window.scrollY);
      const stage = await boxOf(section.locator("[data-stage]"));
      const words = await boxOf(section.locator("[data-sticky]"));
      expect(Math.round(stage.y + scrolled - end), key).toBe(96);
      end = Math.max(bottomOf(stage), bottomOf(words)) + scrolled;
    }
  });
});

for (const viewport of [laptop, phone]) {
  test.describe(`the instruction at the grip, ${viewport.width} wide`, () => {
    test.use({ viewport });

    test("clears the totals", async ({ page }) => {
      await page.goto("/widgets");
      await settle(page);
      for (const { key } of sampleOrder.filter(
        (sample) => sample.key !== "linked",
      )) {
        const t = widgetsPage[key];
        if (!("instruction" in t)) continue;
        const section = sampleNamed(page, t.name);
        await scrollTo(section);
        const instruction = await boxOf(section.getByText(t.instruction));
        const totals = section.locator('[data-spring^="head:"]');
        for (const total of await totals.all()) {
          expect(overlap(instruction, await boxOf(total)), t.name).toBe(false);
        }
        const figure = await boxOf(section.getByRole("figure"));
        expect(instruction.y + instruction.height).toBeLessThanOrEqual(
          figure.y,
        );
      }
    });
  });
}
