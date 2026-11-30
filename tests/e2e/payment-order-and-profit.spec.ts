import { neon } from "@neondatabase/serverless";
import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lessonOne = "/accounting-101/1";

const widgetPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget" });

const sliderOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("slider", { name, exact: true });

/** One of those paid from the amount, by their name and place in the order. */
const claimOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("group", { name, exact: true });

/** The lines of a step-down, top to bottom, by the period it covers. */
const linesOn = (page: Page, period: string) =>
  widgetPaneOn(page).getByRole("list", { name: period }).getByRole("listitem");

const lineOn = (page: Page, name: string) =>
  linesOn(page, "Over the year").filter({
    hasText: new RegExp(`^(minus )?${name} `),
  });

/** Puts the Student on an idea, as moving on through the Lesson will. */
async function moveTo(email: string, idea: number) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  await sql`
    UPDATE lesson_attempts SET current_idea = ${idea}
    WHERE student_id = (SELECT id FROM people WHERE email = ${email})
  `;
}

/**
 * Brings the Student to Lesson 1's third idea, the income statement, which the
 * Chatbot opens beside W3 when the page loads.
 */
async function reachTheYear({ email, page }: { email: string; page: Page }) {
  await page.goto(lessonOne);
  await expect(
    page.getByRole("log", { name: "Conversation" }).getByRole("listitem"),
  ).toHaveCount(1);
  await moveTo(email, 3);
  await page.reload();
  await expect(
    widgetPaneOn(page).getByRole("heading", {
      name: "The cart's year, line by line",
    }),
  ).toBeVisible();
}

const gross = "How profitable is making the coffee?";
const operating = "How profitable is the business?";
const taxable =
  "What is left after the cost of borrowing, which tax is charged on.";
const net = "What is left for the owners.";

/**
 * Opens Lesson 1 for a Student who has not opened it before. The Chatbot opens
 * the first idea, "A company, and who pays for it", and builds W1 beside it.
 */
async function reachWhoPaid(page: Page) {
  await page.goto(lessonOne);
  await expect(
    widgetPaneOn(page).getByRole("heading", { name: "Who paid for the cart" }),
  ).toBeVisible();
}

test("W1: at a price of 20,000 the bank gets 5,000 and Maya 15,000; at 3,000 the bank gets 3,000 and loses 2,000, and Maya gets nothing and loses her 6,000", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachWhoPaid(page);
  const bank = claimOn(page, "The bank, paid first");
  const maya = claimOn(page, "Maya, paid second");

  // As it opens: the price is 11,000, and both get back what they put in.
  await expect(bank.getByRole("listitem")).toHaveText([
    "Bank loan 5,000",
    "Bank gets 5,000 Bank's loss 0",
  ]);
  await expect(maya.getByRole("listitem")).toHaveText([
    "Maya's money 6,000",
    "Maya gets 6,000 Maya's gain or loss 0",
  ]);

  await sliderOn(page, "Price the company sells for").fill("20000");

  await expect(bank.getByRole("listitem")).toHaveText([
    "Bank loan 5,000",
    "Bank gets 5,000 Bank's loss 0",
  ]);
  await expect(maya.getByRole("listitem")).toHaveText([
    "Maya's money 6,000",
    "Maya gets 15,000 Maya's gain or loss +9,000",
  ]);

  await sliderOn(page, "Price the company sells for").fill("3000");

  await expect(bank.getByRole("listitem")).toHaveText([
    "Bank loan 5,000",
    "Bank gets 3,000 Bank's loss 2,000",
  ]);
  await expect(maya.getByRole("listitem")).toHaveText([
    "Maya's money 6,000",
    "Maya gets 0 Maya's gain or loss −6,000",
  ]);
});

test("W1: Maya's gain or loss against the 6,000 she put in sits beside her share", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachWhoPaid(page);
  const maya = claimOn(page, "Maya, paid second");
  await sliderOn(page, "Price the company sells for").fill("20000");
  await expect(maya.getByRole("listitem").last()).toHaveText(
    "Maya gets 15,000 Maya's gain or loss +9,000",
  );

  const share = await maya.getByText("15,000", { exact: true }).boundingBox();
  const beside = await maya
    .getByText("Maya's gain or loss", { exact: true })
    .boundingBox();
  if (!share || !beside) throw new Error("A figure is missing");
  // On the same line as her share, just after it.
  expect(beside.x).toBeGreaterThan(share.x + share.width);
  expect(beside.y).toBeLessThan(share.y + share.height);
  expect(beside.y + beside.height).toBeGreaterThan(share.y);
});

test("W1: the price is split in payment order, the bank's share first and Maya's after it, on one scale", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The shares are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reachWhoPaid(page);
  const split = widgetPaneOn(page).getByRole("group", {
    name: "Price the company sells for",
  });
  await sliderOn(page, "Price the company sells for").fill("20000");
  await expect(split).toContainText("20,000");

  const [bank, maya] = await Promise.all(
    ["The bank", "Maya"].map((name) =>
      split.getByRole("listitem").filter({ hasText: name }).boundingBox(),
    ),
  );
  if (!bank || !maya) throw new Error("A share is missing");
  // 5,000 to the bank, then 15,000 to Maya, end to end.
  expect(maya.x).toBeCloseTo(bank.x + bank.width, 0);
  expect(maya.width / bank.width).toBeCloseTo(3, 1);

  // The bank's own bar, of what it gets, is the length of its share.
  const bankGets = await claimOn(page, "The bank, paid first")
    .getByRole("listitem")
    .last()
    .boundingBox();
  if (!bankGets) throw new Error("The bank's figures are missing");

  // At 3,000 the bank takes it all, and nothing is left for Maya.
  await sliderOn(page, "Price the company sells for").fill("3000");
  await expect(split).toContainText("3,000");
  const mayaAt3000 = await split
    .getByRole("listitem")
    .filter({ hasText: "Maya" })
    .boundingBox();
  expect(mayaAt3000?.width ?? 0).toBe(0);
});

test("W1 at the end of its range: sold for nothing, the bank loses its 5,000 and Maya her 6,000, no more, drawn as losses", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachWhoPaid(page);
  const bank = claimOn(page, "The bank, paid first");
  const maya = claimOn(page, "Maya, paid second");

  await sliderOn(page, "Price the company sells for").fill("0");

  await expect(bank.getByRole("listitem")).toHaveText([
    "Bank loan 5,000",
    "Bank gets 0 Bank's loss 5,000",
  ]);
  await expect(maya.getByRole("listitem")).toHaveText([
    "Maya's money 6,000",
    "Maya gets 0 Maya's gain or loss −6,000",
  ]);
  // A loss looks like a loss: both are in the colour of a loss, which no
  // other figure has.
  const colourOf = (figure: Locator) =>
    figure.evaluate((element) => getComputedStyle(element).color);
  const lossColour = await colourOf(maya.getByText("−6,000", { exact: true }));
  await expect(bank.getByText("5,000", { exact: true }).last()).toHaveCSS(
    "color",
    lossColour,
  );
  expect(await colourOf(maya.getByText("6,000", { exact: true }))).not.toBe(
    lossColour,
  );

  await sliderOn(page, "Price the company sells for").fill("20000");
  const gain = maya.getByText("+9,000", { exact: true });
  await expect(gain).toBeVisible();
  expect(await colourOf(gain)).not.toBe(lossColour);
});

test("W3 shows the year: gross profit 26,000, operating profit 14,500, taxable income 14,000, tax 3,500, net income 10,500, each profit bar with one line on what it measures", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheYear(newStudent);

  await expect(linesOn(page, "Over the year")).toHaveText([
    "Sales 40,000",
    "minus Cost of the coffee sold 14,000",
    `Gross profit 26,000 ${gross}`,
    "minus Pitch rent and permit 8,500",
    "minus Marketing 1,000",
    "minus Wear 2,000",
    `Operating profit 14,500 ${operating}`,
    "minus Interest 500",
    `Taxable income 14,000 ${taxable}`,
    "minus Tax 3,500",
    `Net income 10,500 ${net}`,
  ]);
});

test("W3 at an interest rate of 20%: interest 1,000, taxable income 13,500, tax 3,375, net income 10,125; gross and operating profit marked unchanged, and the changed lines lit", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheYear(newStudent);
  // Nothing is lit or marked before anything moves.
  await expect(
    linesOn(page, "Over the year").filter({ hasText: "unchanged" }),
  ).toHaveCount(0);

  await sliderOn(page, "Interest rate on the loan").fill("20");

  await expect(linesOn(page, "Over the year")).toHaveText([
    "Sales 40,000 unchanged",
    "minus Cost of the coffee sold 14,000 unchanged",
    `Gross profit 26,000 unchanged ${gross}`,
    "minus Pitch rent and permit 8,500 unchanged",
    "minus Marketing 1,000 unchanged",
    "minus Wear 2,000 unchanged",
    `Operating profit 14,500 unchanged ${operating}`,
    "minus Interest 1,000",
    `Taxable income 13,500 ${taxable}`,
    "minus Tax 3,375",
    `Net income 10,125 ${net}`,
  ]);
  for (const changed of ["Interest", "Taxable income", "Tax", "Net income"]) {
    await expect(lineOn(page, changed)).toHaveAttribute("data-changed");
  }
  for (const unchanged of ["Sales", "Gross profit", "Operating profit"]) {
    await expect(lineOn(page, unchanged)).not.toHaveAttribute("data-changed");
  }
});

test("W3 with taxable income below zero: tax is zero, and the loss is drawn below the floor, labelled, and not in the colour of a profit", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The bars are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reachTheYear(newStudent);

  await sliderOn(page, "Interest rate on the loan").fill("20");
  await sliderOn(page, "Sales").fill("20000");

  await expect(linesOn(page, "Over the year")).toHaveText([
    "Sales 20,000",
    "minus Cost of the coffee sold 14,000 unchanged",
    `Gross profit 6,000 ${gross}`,
    "minus Pitch rent and permit 8,500 unchanged",
    "minus Marketing 1,000 unchanged",
    "minus Wear 2,000 unchanged",
    `Operating profit −5,500 a loss ${operating}`,
    "minus Interest 1,000 unchanged",
    `Taxable income −6,500 a loss ${taxable}`,
    "minus Tax 0",
    `Net income −6,500 a loss ${net}`,
  ]);

  const barOf = (name: string) => lineOn(page, name).locator("[data-bar]");
  const floor = await lineOn(page, "Taxable income")
    .getByRole("separator")
    .boundingBox();
  const loss = await barOf("Taxable income").boundingBox();
  const profit = await barOf("Gross profit").boundingBox();
  if (!floor || !loss || !profit) throw new Error("A bar is missing");
  // A profit stands on the floor and reaches up the scale; the loss reaches
  // the other way, below it.
  expect(profit.x).toBeCloseTo(floor.x, 0);
  expect(loss.x + loss.width).toBeCloseTo(floor.x, 0);
  expect(loss.width).toBeGreaterThan(0);

  const background = (bar: Locator) =>
    bar.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(await background(barOf("Taxable income"))).not.toBe(
    await background(barOf("Gross profit")),
  );
  const colour = (figure: Locator) =>
    figure.evaluate((element) => getComputedStyle(element).color);
  expect(
    await colour(
      lineOn(page, "Net income").getByText("−6,500", { exact: true }),
    ),
  ).not.toBe(
    await colour(
      lineOn(page, "Gross profit").getByText("6,000", { exact: true }),
    ),
  );
});

test("touching the Chatbot's words about an amount lights that amount in the Widget, and the words carry its colour", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheYear(newStudent);
  const conversation = page.getByRole("log", { name: "Conversation" });
  // The Chatbot's opening points at three amounts, and reads as plain words.
  await expect(conversation.getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 2: opening idea 3, “What it earned over the year: the income statement”. Gross profit is what is left of sales after the cost of the coffee sold.",
  );
  const aboutGrossProfit = conversation.getByRole("button", {
    name: "Gross profit",
  });
  const aboutSales = conversation.getByRole("button", { name: "sales" });

  // Each carries the colour of its amount: underlined in it, and written in
  // its lighter tint.
  const barColour = (name: string) =>
    lineOn(page, name)
      .locator("[data-bar]")
      .evaluate((bar) => getComputedStyle(bar).backgroundColor);
  await expect(aboutGrossProfit).toHaveCSS(
    "text-decoration-color",
    await barColour("Gross profit"),
  );
  await expect(aboutSales).toHaveCSS(
    "text-decoration-color",
    await barColour("Sales"),
  );
  const colourOf = (words: Locator) =>
    words.evaluate((element) => getComputedStyle(element).color);
  expect(await colourOf(aboutGrossProfit)).not.toBe(await colourOf(aboutSales));

  // Under the pointer, the words light their amount, and only that one.
  await aboutGrossProfit.hover();
  await expect(lineOn(page, "Gross profit")).toHaveAttribute("data-lit");
  await expect(lineOn(page, "Sales")).not.toHaveAttribute("data-lit");
  await page.mouse.move(0, 0);
  await expect(lineOn(page, "Gross profit")).not.toHaveAttribute("data-lit");

  // From the keyboard too. The amount's slider is lit with it.
  await aboutSales.focus();
  await expect(lineOn(page, "Sales")).toHaveAttribute("data-lit");
  await expect(
    widgetPaneOn(page)
      .locator("[data-lit]")
      .filter({
        has: page.getByRole("slider", { name: "Sales", exact: true }),
      }),
  ).toHaveCount(1);
  await expect(lineOn(page, "Gross profit")).not.toHaveAttribute("data-lit");
  await aboutSales.blur();
  await expect(widgetPaneOn(page).locator("[data-lit]")).toHaveCount(0);

  // The saved Widget opens again with the same words pointing at its amounts.
  await page.reload();
  await expect(conversation.getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 2: opening idea 3, “What it earned over the year: the income statement”. Gross profit is what is left of sales after the cost of the coffee sold.",
  );
  await expect(aboutGrossProfit).toBeVisible();
  await aboutGrossProfit.focus();
  await expect(lineOn(page, "Gross profit")).toHaveAttribute("data-lit");
});

test("the payment-order split and the step-down move with no call to the Chatbot, counted at the route", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  const turns: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === `${lessonOne}/turn`) {
      turns.push("turn");
    }
  });

  // Opening the idea is the one turn that builds W1.
  await reachWhoPaid(page);
  expect(turns).toHaveLength(1);
  await sliderOn(page, "Bank loan").fill("8000");
  await sliderOn(page, "Price the company sells for").fill("6000");
  await expect(
    claimOn(page, "The bank, paid first").getByRole("listitem"),
  ).toHaveText(["Bank loan 8,000", "Bank gets 6,000 Bank's loss 2,000"]);
  expect(turns).toHaveLength(1);

  // Opening the next idea is the one turn that builds W3.
  await reachTheYear(newStudent);
  expect(turns).toHaveLength(2);
  await sliderOn(page, "Sales").fill("50000");
  await sliderOn(page, "Cost of the coffee sold").fill("20000");
  await sliderOn(page, "Pitch rent and permit").fill("4000");
  await sliderOn(page, "Interest rate on the loan").fill("0");
  // 50,000 − 20,000 − 4,000 − 1,000 − 2,000 = 23,000, with no interest; 25% tax.
  await expect(lineOn(page, "Net income")).toContainText("17,250");
  expect(turns).toHaveLength(2);
});
