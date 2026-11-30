import { expect, type Page } from "@playwright/test";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const landscapes = [
  { width: 1470, height: 840 },
  { width: 1366, height: 650 },
  { width: 1180, height: 750 },
  { width: 1080, height: 740 },
];

const paneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget", exact: true });

async function fits(page: Page) {
  const pane = paneOn(page);
  for (const size of landscapes) {
    await page.setViewportSize(size);
    await expect
      .poll(
        () =>
          pane.evaluate((pane) => {
            const question = pane.querySelector("section");
            const lastBlock = pane.querySelector("article")?.lastElementChild;
            const bottom = Math.max(
              0,
              ...Array.from(
                lastBlock?.querySelectorAll("*") ?? [],
                (el) => el.getBoundingClientRect().bottom,
              ),
            );
            return {
              pageOverflow: document.documentElement.scrollHeight - innerHeight,
              verticalOverflow: pane.scrollHeight - pane.clientHeight,
              horizontalOverflow: pane.scrollWidth - pane.clientWidth,
              overlap:
                question &&
                bottom &&
                question.getBoundingClientRect().left >=
                  pane.getBoundingClientRect().left
                  ? Math.max(
                      0,
                      Math.floor(bottom - question.getBoundingClientRect().top),
                    )
                  : 0,
            };
          }),
        { message: JSON.stringify(size) },
      )
      .toEqual({
        pageOverflow: 0,
        verticalOverflow: 0,
        horizontalOverflow: 0,
        overlap: 0,
      });
    await expect(
      page.getByRole("textbox", { name: "Ask the Chatbot" }),
    ).toBeInViewport({ ratio: 1 });
  }
}

test("walk through Lesson 1 on the supported landscape screens", async ({
  newStudent,
}) => {
  test.setTimeout(120_000);
  const { page } = newStudent;
  await page.emulateMedia({ reducedMotion: "reduce" });
  let releaseOpening = () => {};
  const held = new Promise<void>((resolve) => {
    releaseOpening = resolve;
  });
  await page.route(
    "**/accounting-101/1/turn",
    async (route) => {
      await held;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto("/accounting-101/1");
  try {
    await expect(page.getByText("The Chatbot is thinking…")).toBeVisible();
    await expect(page.locator(".thinking-mark > span").first()).toHaveCSS(
      "animation-name",
      "none",
    );
  } finally {
    releaseOpening();
  }
  const pane = paneOn(page);
  const ideas = [
    { title: "Who paid for the cart" },
    {
      title: "The cart's balance sheet",
      right: 2,
      wrong: 3,
      explanation: "Two carts, two machines",
    },
    {
      title: "The cart's year, line by line",
      right: 1,
      wrong: 2,
      explanation: "Two carts, two ways of paying",
    },
    { title: "First day to last day", right: 3 },
    { title: "What it cost, or what it might sell for now" },
  ];
  const question = pane.getByRole("region", { name: "Test intuition" });
  const show = question.getByRole("button", {
    name: "Test intuition",
    exact: true,
  });
  const openChoices = async () => {
    if (await show.isVisible()) await show.click();
  };
  const back = question.getByRole("button", { name: "Close answers" });
  for (const [i, idea] of ideas.entries()) {
    await expect(page.getByText(`Idea ${i + 1} of 5`)).toBeVisible();
    await expect(pane.getByRole("heading", { name: idea.title })).toBeVisible({
      timeout: 15000,
    });
    expect(
      await pane.evaluate(
        (el) =>
          el
            .getAnimations({ subtree: true })
            .filter((a) => a.playState === "running").length,
      ),
    ).toBe(0);
    if (idea.right !== undefined) {
      await fits(page);
      if (idea.wrong !== undefined) {
        await openChoices();
        const wrong = question
          .getByRole("list")
          .getByRole("button")
          .nth(idea.wrong);
        await wrong.click();
        await expect(page.getByRole("log")).toContainText("which is wrong");
        // The explanation's Widget can arrive just after the words and fold
        // the answers away, so wait for it before opening them again.
        await expect(
          pane.getByRole("heading", { name: idea.explanation }),
        ).toBeVisible({ timeout: 15000 });
        await openChoices();
        await expect(wrong).toHaveText(/✗ Wrong/);
        await fits(page);
        if (await back.isVisible()) await back.click();
      }
      await openChoices();
      const answer = question
        .getByRole("list")
        .getByRole("button")
        .nth(idea.right);
      await answer.click();
      await expect(answer).toHaveText(/✓ Right/);
      if (await back.isVisible()) await back.click();
    }
    await fits(page);
    await page.getByRole("button", { name: "Go on" }).click();
  }
  await expect(page.getByRole("heading", { name: "What to keep" })).toBeVisible(
    { timeout: 15000 },
  );
  await fits(page);
  const earlier = pane.getByRole("combobox", { name: "Widget to revisit" });
  await expect(earlier).toBeVisible();
  await earlier.selectOption({ label: "Earlier Widget 1" });
  await expect(
    pane.getByRole("heading", { name: "Who paid for the cart" }),
  ).toBeVisible();
  const price = pane.getByRole("slider").first();
  const next = await price.getAttribute("max");
  if (!next) throw new Error("Expected a price slider");
  await price.fill(next);
  await earlier.selectOption("");
  await earlier.selectOption({ label: "Earlier Widget 1" });
  await expect(price).toHaveValue(next);
  await page.getByLabel("Ask the Chatbot").fill("Explain this Widget");
  const asked = page.waitForRequest("**/accounting-101/1/turn");
  await page.getByRole("button", { name: "Send" }).click();
  const body = (await asked).postDataJSON();
  expect(body.activeWidget).toBe("W1");
  await expect(page.getByRole("log")).toContainText(
    "It was given W1’s amounts",
  );
  await fits(page);
});

test("the keyboard leaves two horizontal balance-sheet bars, a reachable message box and a scrolling Widget", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.setViewportSize({ width: 1080, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/accounting-101/1");
  await page.getByRole("button", { name: "Go on" }).click();
  const pane = paneOn(page);
  const owns = pane.getByRole("group", { name: "Owns", exact: true });
  await expect(owns).toContainText("11,000");
  // Even a zero-height segment keeps its name and exact value in sight.
  await pane.getByRole("slider", { name: "Bank loan", exact: true }).fill("0");
  const machine = owns
    .getByRole("listitem")
    .filter({ hasText: "Coffee machine" });
  await expect(machine).toContainText("0");
  await expect(
    machine.getByText("Coffee machine", { exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await pane
    .getByRole("slider", { name: "Bank loan", exact: true })
    .fill("5000");
  await expect(
    owns.locator("[data-amount]").filter({ hasText: "Total" }),
  ).toHaveCount(1);
  const debt = pane
    .getByRole("listitem")
    .filter({ hasText: "Owes the bank" })
    .locator("[data-bar]");
  const rect = await debt.boundingBox();
  if (!rect) throw new Error("Missing bank loan segment");
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    rect.x + rect.width / 2,
    rect.y + rect.height / 2 - rect.height / 4,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect(
    pane.getByRole("slider", { name: "Bank loan", exact: true }),
  ).not.toHaveValue("5000");
  await page.getByLabel("Ask the Chatbot").focus();
  // Safari shrinks the visual viewport while keeping the layout viewport.
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("Missing visual viewport");
    Object.defineProperty(viewport, "height", {
      configurable: true,
      value: 550,
    });
    viewport.dispatchEvent(new Event("resize"));
  });
  const message = page.getByRole("textbox", { name: "Ask the Chatbot" });
  await expect
    .poll(async () => {
      const box = await message.boundingBox();
      return box ? box.y + box.height : Infinity;
    })
    .toBeLessThanOrEqual(550);
  await expect
    .poll(() => pane.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  const bank = pane.getByRole("group", {
    name: "Owes + what's left",
    exact: true,
  });
  const bars = (stack: typeof owns) => stack.locator("[data-bar]");
  const ownBars = await bars(owns).evaluateAll((items) =>
    items.map((el) => el.getBoundingClientRect().toJSON()),
  );
  const debtBars = await bars(bank).evaluateAll((items) =>
    items.map((el) => el.getBoundingClientRect().toJSON()),
  );
  expect(ownBars).toHaveLength(3);
  expect(debtBars).toHaveLength(2);
  expect(ownBars[0].height).toBeLessThan(ownBars[0].width);
  expect(ownBars[0].height).toBeCloseTo(ownBars[1].height, 0);
  expect(debtBars[0].y).toBeGreaterThan(ownBars[0].y + ownBars[0].height);
  for (const group of [ownBars, debtBars]) {
    for (const [i, bar] of group.slice(1).entries()) {
      expect(bar.y).toBeCloseTo(group[0].y, 0);
      expect(bar.x).toBeCloseTo(group[i].right, 0);
    }
  }
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", {
      configurable: true,
      value: 348,
    });
    window.visualViewport?.dispatchEvent(new Event("resize"));
  });
  await expect
    .poll(async () => {
      const box = await message.boundingBox();
      return box ? box.y + box.height : Infinity;
    })
    .toBeLessThanOrEqual(348);
  await pane.getByRole("button").last().scrollIntoViewIfNeeded();
  await expect(pane.getByRole("button").last()).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("Missing visual viewport");
    Reflect.deleteProperty(viewport, "height");
    viewport.dispatchEvent(new Event("resize"));
  });
  await page.setViewportSize({ width: 1180, height: 353 });
  await expect
    .poll(() => pane.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  await page.setViewportSize({ width: 1080, height: 740 });
  await expect
    .poll(() => pane.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBe(0);
});
