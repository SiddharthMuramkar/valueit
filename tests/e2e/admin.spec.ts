import AxeBuilder from "@axe-core/playwright";
import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { enterAs, removeAccess, rowOf, stateOf, test } from "./made-up-people";
import { settle } from "./site/visit";

// The owner's admin page in the site's frame and parts (docs/design-spec.md
// §9.9), as the owner's browser draws it. What it does is checked in
// access.spec.ts and course-material.spec.ts.

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const sql = () => neon(process.env.DATABASE_URL ?? "");

/** A token as the browser works it out on this page, in this theme. */
function token(
  page: Page,
  property: "color" | "font-size",
  name: string,
): Promise<string> {
  return page.evaluate(
    ([property, name]) => {
      const probe = document.createElement("div");
      probe.style.setProperty(property, `var(${name})`);
      document.body.append(probe);
      const value = getComputedStyle(probe).getPropertyValue(property);
      probe.remove();
      return value;
    },
    [property, name] as const,
  );
}

/** What a state cell holds: its tag, or the quiet words of a removal. */
function stateMark(page: Page, email: string) {
  return stateOf(page, email).locator(":scope > *");
}

const clear = "rgba(0, 0, 0, 0)";

/** Axe's findings against WCAG 2.2 A and AA, one line each. */
async function violations(page: Page) {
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
  return results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) => `${violation.id}: ${node.target.join(" ")} (${violation.help})`,
    ),
  );
}

/**
 * Every element on the page, or its ::before or ::after, drawn heavier than
 * 680, read as tests/e2e/site/type.spec.ts reads the public pages. Text no
 * one sees is left out: what is not rendered, and what is clipped to a pixel
 * for screen readers only.
 */
function heavyText(page: Page): Promise<string[]> {
  return page.evaluate((heaviest) => {
    const unseen = (element: Element) => {
      if (!element.checkVisibility({ visibilityProperty: true })) return true;
      for (let at: Element | null = element; at; at = at.parentElement) {
        const box = at.getBoundingClientRect();
        const style = getComputedStyle(at);
        const clips = style.overflow !== "visible" || style.clipPath !== "none";
        if (clips && (box.width <= 1 || box.height <= 1)) return true;
      }
      return false;
    };
    const found: string[] = [];
    for (const element of document.body.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        if (pseudo && /^(?:none|normal)$/.test(style.content)) continue;
        if (Number(style.fontWeight) <= heaviest || unseen(element)) continue;
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
        found.push(
          `<${element.localName}>${pseudo ?? ""} at ${style.fontWeight}: "${text.slice(0, 48)}"`,
        );
      }
    }
    return found;
  }, 680);
}

const widths = [
  { width: 1180, height: 820 },
  { width: 390, height: 844 },
];

/** One model call on record for a person, so the usage table has a row. */
async function recordACall(email: string) {
  await sql()`
    INSERT INTO usage_records (student_id, job, model, input_tokens, output_tokens, web_searches)
    SELECT id, 'teach', 'model A', 12, 3, 0 FROM people WHERE email = ${email}
  `;
}

test("the admin page sits in the site's frame, with Sign out in the header", async ({
  page,
}) => {
  await enterAs(page, "owner@example.test");
  await page.goto("/admin");

  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "ValueIt", exact: true }),
  ).toHaveAttribute("href", "/");
  await expect(
    header.getByRole("link", { name: "Accounting 101" }),
  ).toHaveAttribute("href", "/accounting-101");
  await expect(
    header.getByRole("button", { name: /^Use the (dark|light) theme$/ }),
  ).toBeVisible();
  await expect(header.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect(
    header.getByRole("link", { name: "Ask for access" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1, name: "Admin" }),
  ).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
});

test("every table wears the table look: a small quiet header row over an edge rule, then rows at the body size", async ({
  newPerson,
  page,
}) => {
  await recordACall(newPerson.email);
  await enterAs(page, "owner@example.test");
  await page.goto("/admin");
  const micro = await token(page, "font-size", "--text-micro");
  const body = await token(page, "font-size", "--text-body");
  const quiet = await token(page, "color", "--color-ink-quiet");
  const edge = await token(page, "color", "--color-edge");

  const tables = page.getByRole("main").getByRole("table");
  await expect(tables).toHaveCount(4);
  for (const name of [
    "Who has signed in",
    "Usage per Student",
    "Source files",
    "Imports",
  ]) {
    const table = page.getByRole("table", { name });
    await expect(table).toBeVisible();
    for (const heading of await table.locator("thead th").all()) {
      await expect(heading).toHaveCSS("font-size", micro);
      await expect(heading).toHaveCSS("color", quiet);
      await expect(heading).toHaveCSS("border-bottom-style", "solid");
      await expect(heading).toHaveCSS("border-bottom-width", "1px");
      await expect(heading).toHaveCSS("border-bottom-color", edge);
    }
    await expect(table.locator("tbody td").first()).toHaveCSS(
      "font-size",
      body,
    );
  }
});

test("each person's state is a tag: awaiting is dashed, approved is solid, removed is quiet text", async ({
  page,
}) => {
  await enterAs(page, "owner@example.test");
  await page.goto("/admin");
  const ink = await token(page, "color", "--color-ink");
  const quiet = await token(page, "color", "--color-ink-quiet");
  const edge = await token(page, "color", "--color-edge");
  const washStrong = await token(page, "color", "--color-wash-strong");

  const awaiting = stateMark(page, "awaiting@example.test");
  await expect(awaiting).toHaveText("Awaiting approval");
  await expect(awaiting).toHaveCSS("border-top-style", "dashed");
  await expect(awaiting).toHaveCSS("border-top-color", edge);
  await expect(awaiting).toHaveCSS("background-color", clear);
  await expect(awaiting).toHaveCSS("color", quiet);

  // The owner always has access: true now, as an approval is.
  for (const email of ["student@example.test", "owner@example.test"]) {
    const solid = stateMark(page, email);
    await expect(solid).toHaveCSS("border-top-style", "solid");
    await expect(solid).toHaveCSS("background-color", washStrong);
    await expect(solid).toHaveCSS("color", ink);
  }
  await expect(stateMark(page, "student@example.test")).toHaveText("Approved");
  await expect(stateMark(page, "owner@example.test")).toHaveText("Owner");

  const removed = stateMark(page, "removed@example.test");
  await expect(removed).toHaveText("Removed");
  await expect(removed).toHaveCSS("border-top-width", "0px");
  await expect(removed).toHaveCSS("background-color", clear);
  await expect(removed).toHaveCSS("color", quiet);
});

test("Approve is a compact primary, and Remove a compact secondary", async ({
  newPerson,
  page,
}) => {
  await enterAs(page, "owner@example.test");
  await page.goto("/admin");
  const row = rowOf(page, newPerson.email);
  const approve = row.getByRole("button", { name: "Approve" });
  const remove = row.getByRole("button", { name: "Remove" });

  for (const button of [approve, remove]) {
    await expect(button).toHaveCSS("height", "36px");
  }
  await expect(approve).toHaveCSS(
    "background-color",
    await token(page, "color", "--color-accent"),
  );
  await expect(approve).toHaveCSS(
    "color",
    await token(page, "color", "--color-on-accent"),
  );
  await expect(remove).toHaveCSS("background-color", clear);
  await expect(remove).toHaveCSS(
    "border-top-color",
    await token(page, "color", "--color-edge"),
  );
  await expect(remove).toHaveCSS(
    "color",
    await token(page, "color", "--color-ink"),
  );
});

test("Remove asks once, in place, before it acts: Keep, or Escape, leaves the person as they were", async ({
  newPerson,
  ownerPage,
}) => {
  // The page lists every file the test copy has ever been given, and this
  // opens it three times.
  test.slow();
  const sent: string[] = [];
  ownerPage.on("request", (request) => {
    if (request.method() === "POST") sent.push(request.url());
  });
  await ownerPage.goto("/admin");
  // Remove asks only once the page's scripts run.
  await ownerPage.waitForLoadState("networkidle");
  const row = rowOf(ownerPage, newPerson.email);
  const remove = row.getByRole("button", { name: "Remove" });
  const asking = row.getByRole("group", { name: "Remove access?" });
  const keep = asking.getByRole("button", { name: "Keep" });

  await remove.click();
  await expect(asking).toContainText("Remove access?");
  await expect(asking.getByRole("button")).toHaveText(["Remove", "Keep"]);
  await expect(keep).toBeFocused();
  // One question at a time: Approve waits until this one is answered.
  await expect(row.getByRole("button", { name: "Approve" })).toBeHidden();

  await keep.click();
  await expect(asking).toHaveCount(0);
  await expect(remove).toBeFocused();
  await expect(row.getByRole("button", { name: "Approve" })).toBeVisible();

  await remove.press("Enter");
  await expect(keep).toBeFocused();
  await ownerPage.keyboard.press("Escape");
  await expect(asking).toHaveCount(0);
  await expect(remove).toBeFocused();

  // Pressed twice in a row, it still only asks: the second press lands on
  // the question, which stands where Remove stood.
  await remove.dblclick();
  await expect(asking.getByRole("button")).toHaveText(["Remove", "Keep"]);
  await keep.click();

  expect(sent).toEqual([]);
  await ownerPage.reload();
  await expect(stateOf(ownerPage, newPerson.email)).toHaveText(
    "Awaiting approval",
  );

  // Answered, it acts.
  await removeAccess(ownerPage, newPerson.email);
  await expect(stateOf(ownerPage, newPerson.email)).toHaveText("Removed");
});

test("the Course material section uses the same parts and buttons: fields of the site's look, Add file, and each file's Import and Download", async ({
  page,
}) => {
  await enterAs(page, "owner@example.test");
  await page.goto("/admin");
  const accent = await token(page, "color", "--color-accent");
  const edge = await token(page, "color", "--color-edge");
  const raised = await token(page, "color", "--color-raised");
  const washStrong = await token(page, "color", "--color-wash-strong");

  // A field is 44px, on the raised fill inside an edge; Add file stands as
  // tall, the form's one primary.
  for (const field of [
    page.getByLabel("File", { exact: true }),
    page.getByLabel("Where it came from"),
  ]) {
    await expect(field).toHaveCSS("height", "44px");
    await expect(field).toHaveCSS("border-top-color", edge);
    await expect(field).toHaveCSS("background-color", raised);
  }
  const add = page.getByRole("button", { name: "Add file" });
  await expect(add).toHaveCSS("height", "44px");
  await expect(add).toHaveCSS("background-color", accent);

  // In a file's row, as in a person's: the compact primary and the compact secondary.
  const file = page
    .getByRole("table", { name: "Source files" })
    .getByRole("row")
    .filter({ hasText: "accounting-101.json" })
    .first();
  const importIt = file.getByRole("button", { name: "Import" });
  const download = file.getByRole("link", { name: "Download" });
  await expect(importIt).toHaveCSS("height", "36px");
  await expect(importIt).toHaveCSS("background-color", accent);
  await expect(download).toHaveCSS("height", "36px");
  await expect(download).toHaveCSS("background-color", clear);
  await expect(download).toHaveCSS("border-top-color", edge);

  // A published import says so with a solid tag, as an approval does.
  const published = page
    .getByRole("table", { name: "Imports" })
    .getByRole("row")
    .filter({ hasText: "accounting-101.json" })
    .first()
    .getByRole("cell")
    .nth(3)
    .locator(":scope > *");
  await expect(published).toHaveText("Published");
  await expect(published).toHaveCSS("background-color", washStrong);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`on a ${colorScheme} device`, () => {
    test.use({ colorScheme });

    test("the admin page passes axe at 1180 and at 390, with a row asking", async ({
      newPerson,
      page,
    }) => {
      // The page lists every file the test copy has ever been given.
      test.slow();
      await recordACall(newPerson.email);
      await enterAs(page, "owner@example.test");
      for (const size of widths) {
        await page.setViewportSize(size);
        await page.goto("/admin");
        await settle(page);
        // One row asks; every other row shows Remove as it rests.
        const row = rowOf(page, newPerson.email);
        await row.getByRole("button", { name: "Remove" }).click();
        await expect(
          row.getByRole("group", { name: "Remove access?" }),
        ).toBeVisible();
        // Back to the top, where the sticky header lies over no row. Left
        // where the press scrolled it, the page has some row's button under
        // the header, and axe takes the header's Sign out for something
        // covering that button.
        await page.evaluate(() =>
          window.scrollTo({ top: 0, behavior: "instant" }),
        );
        expect(await violations(page)).toEqual([]);
      }
    });
  });
}

test("nothing on the admin page is drawn heavier than 680, at 1180 and at 390", async ({
  newPerson,
  page,
}) => {
  await recordACall(newPerson.email);
  await enterAs(page, "owner@example.test");
  await page.goto("/admin");
  for (const size of widths) {
    await page.setViewportSize(size);
    await settle(page);
    expect(await heavyText(page)).toEqual([]);
  }
});
