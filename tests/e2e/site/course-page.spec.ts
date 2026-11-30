import { expect, type Page, test } from "@playwright/test";
import { coursePage } from "../../../src/site/content/course-page";
import { shared } from "../../../src/site/content/shared";
import { settle } from "./visit";

// The Course as a ledger (docs/design-spec.md §9.4), measured in the browser:
// Accounting 101's name stays beside its twelve Lessons, each row in its type
// with its state as a tag, the total under its rule, the foot's one primary
// button, and a jump to a Topic's id, at a laptop's width and a phone's.

const laptop = { width: 1180, height: 820 };
const phone = { width: 390, height: 844 };

/** What a token comes to on this page: a probe takes it as one property. */
function resolved(page: Page, property: string, value: string) {
  return page.evaluate(
    ([name, token]) => {
      const probe = document.createElement("span");
      probe.style.setProperty(name, token);
      document.body.append(probe);
      const computed = getComputedStyle(probe).getPropertyValue(name);
      probe.remove();
      return computed;
    },
    [property, value] as const,
  );
}

async function box(page: Page, locator: ReturnType<Page["locator"]>) {
  const found = await locator.boundingBox();
  if (!found) throw new Error(`${locator} has no box on ${page.url()}`);
  return found;
}

function lessonsOf(page: Page) {
  return page
    .getByRole("list", { name: "Accounting 101" })
    .locator(":scope > li");
}

for (const viewport of [laptop, phone]) {
  test(`the opening holds the h1, the lead and the dated status line, then the Course scale stands clear of them, ${viewport.width} wide`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/course");
    await settle(page);
    const h1 = await box(page, page.getByRole("heading", { level: 1 }));
    const lead = await box(page, page.getByText(coursePage.lead));
    const line = page.locator("p", { has: page.locator("time") }).first();
    const status = await box(page, line);
    expect(h1.y).toBeLessThan(lead.y);
    expect(lead.y + lead.height).toBeLessThanOrEqual(status.y);
    await expect(line).toHaveCSS(
      "font-size",
      await resolved(page, "font-size", "var(--text-note)"),
    );
    const scale = await box(page, page.locator('[data-widget="course-scale"]'));
    const clear = Number.parseFloat(
      await resolved(page, "padding-top", "var(--s8)"),
    );
    expect(scale.y - (status.y + status.height)).toBeGreaterThanOrEqual(
      clear - 1,
    );
  });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`on a ${scheme} device, 1180 wide`, () => {
    test.use({ colorScheme: scheme, viewport: laptop });

    test("the total is a ledger's: a 1px rule in the edge colour, then the line in the serif at the title size, on the split line", async ({
      page,
    }) => {
      await page.goto("/course");
      await settle(page);
      const total = page.getByText("About 137 Lessons planned", {
        exact: true,
      });
      await expect(total).toHaveCSS(
        "font-family",
        /^"?Source Serif 4 Variable"?,/,
      );
      await expect(total).toHaveCSS(
        "font-size",
        await resolved(page, "font-size", "var(--text-title)"),
      );
      await expect(total).toHaveCSS(
        "color",
        await resolved(page, "color", "var(--color-ink)"),
      );
      await expect(total).toHaveCSS("border-top-width", "1px");
      await expect(total).toHaveCSS("border-top-style", "solid");
      await expect(total).toHaveCSS(
        "border-top-color",
        await resolved(page, "color", "var(--color-edge)"),
      );
      // On the split line, under each Topic's "Lesson titles not set yet".
      const plan = page
        .getByText(coursePage.provisional.note, { exact: true })
        .last();
      expect(Math.round((await box(page, total)).x)).toBe(
        Math.round((await box(page, plan)).x),
      );
    });

    test("each Lesson's row: its number quiet and tabular, its title in Inter at the body size in ink, its state a tag at the row's end", async ({
      page,
    }) => {
      await page.goto("/course");
      await settle(page);
      const rows = lessonsOf(page);
      await expect(rows).toHaveCount(12);

      const row = rows.nth(1);
      const number = row.locator("span").filter({ hasText: /^2$/ });
      await expect(number).toHaveCSS(
        "color",
        await resolved(page, "color", "var(--color-ink-quiet)"),
      );
      await expect(number).toHaveCSS("font-variant-numeric", /tabular-nums/);
      const title = row.getByText("How profit is counted", { exact: true });
      await expect(title).toHaveCSS("font-family", /^"?Inter Variable"?,/);
      await expect(title).toHaveCSS(
        "font-size",
        await resolved(page, "font-size", "var(--text-body)"),
      );
      await expect(title).toHaveCSS(
        "color",
        await resolved(page, "color", "var(--color-ink)"),
      );
      const tag = row.getByText("Not open yet", { exact: true });
      await expect(tag).toHaveCSS("border-top-style", "dashed");
      const [rowBox, tagBox] = [await box(page, row), await box(page, tag)];
      expect(Math.round(tagBox.x + tagBox.width)).toBe(
        Math.round(rowBox.x + rowBox.width),
      );
    });

    test("Lesson 1 carries a solid 'Lesson Plan written' tag and opens to its 25-minute bar, lying under its title", async ({
      page,
    }) => {
      await page.goto("/course");
      await settle(page);
      const row = lessonsOf(page).first();
      const written = row.getByText("Lesson Plan written", { exact: true });
      await expect(written).toHaveCSS("border-top-style", "solid");
      await expect(written).toHaveCSS(
        "background-color",
        await resolved(page, "background-color", "var(--color-wash-strong)"),
      );
      const bar = row.locator('[data-widget="lesson-minutes"]');
      await expect(bar).toBeVisible();
      await expect(bar.locator('[data-lay="flat"]')).toHaveCount(1);
      const title = row.getByText("What a company owns, owes and earns", {
        exact: true,
      });
      const [barBox, titleBox] = [await box(page, bar), await box(page, title)];
      expect(barBox.y).toBeGreaterThan(titleBox.y + titleBox.height - 1);
      expect(Math.abs(barBox.x - titleBox.x)).toBeLessThanOrEqual(1);
    });

    test("Accounting 101's name and sentences stay in view beside its Lessons", async ({
      page,
    }) => {
      await page.goto("/course");
      await settle(page);
      await lessonsOf(page).nth(6).scrollIntoViewIfNeeded();
      const name = page.getByRole("heading", {
        level: 2,
        name: "Accounting 101",
      });
      await expect(name).toBeInViewport();
      await expect(
        page.getByText(coursePage.accounting101.example, { exact: true }),
      ).toBeInViewport();
      const stickyTop = await resolved(
        page,
        "padding-top",
        "var(--sticky-top)",
      );
      expect(Math.round((await box(page, name)).y)).toBe(
        Math.round(Number.parseFloat(stickyTop)),
      );
    });

    test("the foot has two paragraphs, then 'Go through a sample Lesson' in the primary look", async ({
      page,
    }) => {
      await page.goto("/course");
      await settle(page);
      const button = page.getByRole("link", {
        name: "Go through a sample Lesson",
      });
      await expect(button).toHaveCSS(
        "background-color",
        await resolved(page, "background-color", "var(--color-accent)"),
      );
      await expect(button).toHaveCSS(
        "color",
        await resolved(page, "color", "var(--color-on-accent)"),
      );
      const order = page.getByText(coursePage.order, { exact: true });
      const note = page.getByText(shared.needsLaptop, { exact: true });
      const buttonBox = await box(page, button);
      expect((await box(page, order)).y).toBeLessThan(buttonBox.y);
      const noteBox = await box(page, note);
      expect(noteBox.y + noteBox.height).toBeLessThanOrEqual(buttonBox.y);
    });
  });
}

test.describe("a jump to a Topic, 1180 wide", () => {
  test.use({ viewport: laptop });

  for (const [id, name] of [
    ["accounting-101", "Accounting 101"],
    ["statistics-for-finance", "Statistics for Finance"],
  ] as const) {
    test(`/course#${id} lands ${name}'s name clear of the header, and flashes it`, async ({
      page,
    }) => {
      await page.goto(`/course#${id}`);
      await settle(page);
      const heading = page.getByRole("heading", { level: 2, name });
      await expect(heading).toBeInViewport();
      await expect(heading).toHaveCSS("animation-name", "target-flash");
      const header = await box(page, page.getByRole("banner"));
      expect((await box(page, heading)).y).toBeGreaterThanOrEqual(
        header.y + header.height,
      );
    });
  }
});

test.describe("in one column, 390 wide", () => {
  test.use({ viewport: phone });

  test("nothing sticks: Accounting 101's name scrolls away with the page", async ({
    page,
  }) => {
    await page.goto("/course");
    await settle(page);
    await lessonsOf(page).nth(6).scrollIntoViewIfNeeded();
    await expect(
      page.getByRole("heading", { level: 2, name: "Accounting 101" }),
    ).not.toBeInViewport();
  });

  test("each Lesson's tags go under its title, on the title's edge", async ({
    page,
  }) => {
    await page.goto("/course");
    await settle(page);
    const row = lessonsOf(page).nth(1);
    const title = row.getByText("How profit is counted", { exact: true });
    const tag = row.getByText("Not open yet", { exact: true });
    const [titleBox, tagBox] = [await box(page, title), await box(page, tag)];
    expect(tagBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1);
    expect(Math.abs(tagBox.x - titleBox.x)).toBeLessThanOrEqual(1);
  });
});
