import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { accounting101 } from "../../src/course/accounting-101";
import { access, accessSteps } from "../../src/site/content/access";
import { chrome } from "../../src/site/content/chrome";
import { enterAs, test } from "./made-up-people";
import { settle } from "./site/visit";

// The pages a signed-in person sees, in the site's frame (docs/design-spec.md
// §9.9 and §8.7's Note card), entered as the made-up accounts: what each
// shows, and that each passes axe (WCAG 2.2 A and AA) at a laptop's width and
// a phone's, on a light device (Paper) and a dark one (Slate), with nothing
// drawn heavier than 680 and nothing scrolling sideways.

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const wcag22 = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

const widths = [
  { name: "1180 wide", width: 1180, height: 820 },
  { name: "390 wide", width: 390, height: 844 },
];

const schemes = ["light", "dark"] as const;

/** Axe's findings, one line each, so a failure names the rule and the place. */
async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(wcag22).analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) => `${violation.id}: ${node.target.join(" ")} (${violation.help})`,
    ),
  );
}

/**
 * Every element drawn heavier than 680 that someone can see, with its
 * ::before or ::after; text clipped to a pixel for screen readers is left out.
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

/** How far the page reaches past the window's right edge, in CSS pixels. */
function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

/**
 * The page as it is, again at each width on each device: axe finds nothing,
 * nothing is drawn heavier than 680, and nothing scrolls sideways.
 */
async function expectAccessibleEverywhere(page: Page) {
  for (const colorScheme of schemes) {
    await page.emulateMedia({ colorScheme });
    for (const { name, width, height } of widths) {
      await page.setViewportSize({ width, height });
      await page.reload();
      await settle(page);
      const where = `${page.url()} on a ${colorScheme} device at ${name}`;
      expect(await violations(page), where).toEqual([]);
      expect(await heavyText(page), where).toEqual([]);
      expect(await sidewaysOverflow(page), where).toBeLessThanOrEqual(0);
    }
  }
}

/**
 * The site's frame: the skip link first, the header, one h1 in main, the
 * footer. From a fresh load, so the first Tab starts at the top of the page
 * whichever way it was reached.
 */
async function expectTheSiteFrame(page: Page, h1: string) {
  await page.reload();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: chrome.skipLink })).toBeFocused();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1, name: h1 }),
  ).toBeVisible();
}

/** Sign out in the header, in the place of the access button. */
async function expectSignOutInTheHeader(page: Page) {
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
  await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);
}

/** The steps on the split line, and which one is marked as the current one. */
async function expectSteps(steps: Locator, current: number) {
  const items = steps.getByRole("listitem");
  await expect(items).toContainText(accessSteps.map((step) => step.text));
  for (const [index, item] of (await items.all()).entries()) {
    if (index === current) {
      await expect(item).toHaveAttribute("aria-current", "step");
    } else {
      await expect(item).not.toHaveAttribute("aria-current");
    }
  }
}

/** The links and buttons in main that are filled: a primary button's look. */
function filledActions(page: Page): Promise<string[]> {
  return page
    .getByRole("main")
    .evaluate((main) =>
      [...main.querySelectorAll("a, button")]
        .filter(
          (action) =>
            getComputedStyle(action).backgroundColor !== "rgba(0, 0, 0, 0)",
        )
        .map((action) => (action.textContent ?? "").trim()),
    );
}

/** A computed font-family whose first choice is the serif, or Inter. */
const serif = /^"?Source Serif 4 Variable"?,/;
const inter = /^"?Inter Variable"?,/;

test.describe("Sign in", () => {
  test("has the h1, the access lead, the two links, and the three steps with the first current", async ({
    page,
  }) => {
    await page.goto("/sign-in");

    await expectTheSiteFrame(page, "Sign in to ValueIt");
    const main = page.getByRole("main");
    await expect(main.getByText(access.lead)).toBeVisible();
    await expect(
      main.getByRole("link", { name: "How access works" }),
    ).toHaveAttribute("href", "/access");
    await expect(main.getByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    await expectSteps(
      main.getByRole("list", { name: "Sign in to ValueIt" }),
      0,
    );
  });

  test("passes axe on a light and a dark device, at 1180 and 390", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await expectAccessibleEverywhere(page);
  });
});

test.describe("Waiting", () => {
  test("awaiting: who is signed in, Sign out, and the steps with the owner's approval current", async ({
    page,
  }) => {
    await enterAs(page, "awaiting@example.test");
    await expect(page).toHaveURL("/waiting");

    await expectTheSiteFrame(page, "The owner has not let you in yet");
    await expectSignOutInTheHeader(page);
    const main = page.getByRole("main");
    await expect(
      main.getByText("You are signed in as awaiting@example.test."),
    ).toBeVisible();
    await expect(
      main.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeVisible();
    await expectSteps(
      main.getByRole("list", { name: "The owner has not let you in yet" }),
      1,
    );
  });

  test("removed: a dashed-edged note in the place of the steps", async ({
    page,
  }) => {
    await enterAs(page, "removed@example.test");
    await expect(page).toHaveURL("/waiting");

    await expectTheSiteFrame(page, "The owner has removed your access");
    const main = page.getByRole("main");
    await expect(main.getByRole("list")).toHaveCount(0);
    const note = main.getByText(
      "ValueIt is closed to you unless the owner lets you back in.",
    );
    await expect(note).toBeVisible();
    await expect(note.locator("..")).toHaveCSS("border-top-style", "dashed");
  });

  for (const email of ["awaiting@example.test", "removed@example.test"]) {
    test(`passes axe as ${email}, on a light and a dark device, at 1180 and 390`, async ({
      page,
    }) => {
      await enterAs(page, email);
      await expect(page).toHaveURL("/waiting");
      await expectAccessibleEverywhere(page);
    });
  }
});

test.describe("The Topic page", () => {
  test("lists the Lessons with their states as tags, the next one as the one primary button, and Notes in the header", async ({
    page,
  }) => {
    await enterAs(page, "student@example.test");
    await expect(page).toHaveURL("/accounting-101");

    await expectTheSiteFrame(page, "Accounting 101");
    await expectSignOutInTheHeader(page);
    await expect(
      page
        .getByRole("banner")
        .getByRole("link", { name: "Notes", exact: true }),
    ).toHaveAttribute("href", "/notes");

    const rows = page
      .getByRole("list", { name: "Lessons" })
      .getByRole("listitem");
    await expect(rows).toHaveCount(12);
    // Lesson 1 is next: a solid tag, and the page's one filled button.
    const next = rows.first().getByText("Next", { exact: true });
    await expect(next).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    expect(await filledActions(page)).toEqual([accounting101.lessons[0]]);
    // A closed Lesson: a dashed tag, and no way in.
    const closed = rows.last().getByText("Closed", { exact: true });
    await expect(closed).toHaveCSS("border-top-style", "dashed");
    await expect(rows.last().getByRole("link")).toHaveCount(0);
  });

  test("on a phone, as on the Course page, a Lesson's tag goes under its title, on the title's edge", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await enterAs(page, "student@example.test");
    await expect(page).toHaveURL("/accounting-101");

    const row = page
      .getByRole("list", { name: "Lessons" })
      .getByRole("listitem")
      .nth(1);
    const title = await row
      .getByText(accounting101.lessons[1], { exact: true })
      .boundingBox();
    const tag = await row.getByText("Closed", { exact: true }).boundingBox();
    if (!title || !tag) throw new Error("Lesson 2's title or tag is not drawn");
    expect(tag.y).toBeGreaterThanOrEqual(title.y + title.height);
    expect(Math.abs(tag.x - title.x)).toBeLessThan(1);
  });

  for (const email of ["student@example.test", "owner@example.test"]) {
    test(`passes axe as ${email}, on a light and a dark device, at 1180 and 390`, async ({
      page,
    }) => {
      await enterAs(page, email);
      await expect(page).toHaveURL("/accounting-101");
      await expectAccessibleEverywhere(page);
    });
  }
});

test.describe("Notes", () => {
  test("with nothing saved yet, Notes says so, in the site's frame", async ({
    newStudent,
  }) => {
    const { page } = newStudent;
    await page.goto("/notes");

    await expectTheSiteFrame(page, "Notes");
    await expectSignOutInTheHeader(page);
    await expect(
      page.getByRole("main").getByText("You haven’t saved anything yet."),
    ).toBeVisible();
    await expectAccessibleEverywhere(page);
  });

  test("a saved Note is a Note card in the list and on its own page, and both pass axe", async ({
    newStudent,
  }) => {
    test.slow();
    const { page } = newStudent;
    await page.goto("/accounting-101/1");
    await expect(page.getByRole("log")).toContainText("Scripted reply 1");
    await page.getByRole("button", { name: "Save answer" }).click();
    await expect(
      page.getByRole("button", { name: "Answer saved" }),
    ).toBeVisible();

    // The Note's own page: its card, with the Lesson, the Chatbot's words in
    // the serif, and the Student's own line in Inter.
    await page.goto("/notes");
    await page
      .getByRole("main")
      .getByRole("link", { name: /Chatbot answer/ })
      .click();
    await page.waitForURL(/\/notes\/[\w-]+$/);
    await expectTheSiteFrame(page, "A company, and who pays for it");
    const card = page.getByRole("region", { name: "Chatbot answer" });
    await expect(card.getByRole("link", { name: /^Lesson 1: / })).toBeVisible();
    await expect(card.getByText(/^Scripted reply 1/)).toHaveCSS(
      "font-family",
      serif,
    );
    await page.getByLabel("Your line").fill("Remember who owns the cart.");
    await page.getByRole("button", { name: "Save line" }).click();
    await expect(page.getByRole("status")).toHaveText("Line saved");
    await expect(page.getByLabel("Your line")).toHaveCSS("font-family", inter);
    await expectAccessibleEverywhere(page);

    // The list: one card, a link to the Note, the saved words in the serif
    // and the Student's own line under them in Inter.
    await page.goto("/notes");
    const listed = page.getByRole("main").getByRole("listitem");
    await expect(listed).toHaveCount(1);
    const link = listed.getByRole("link");
    await expect(link).toContainText("Chatbot answer");
    await expect(link).toContainText("Lesson 1, idea 1");
    await expect(link.getByText(/^Scripted reply 1/)).toHaveCSS(
      "font-family",
      serif,
    );
    await expect(link.getByText("Remember who owns the cart.")).toHaveCSS(
      "font-family",
      inter,
    );
    await expectAccessibleEverywhere(page);
  });
});
