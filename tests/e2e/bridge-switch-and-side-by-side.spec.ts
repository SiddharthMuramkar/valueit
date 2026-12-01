import { neon } from "@neondatabase/serverless";
import { expect, type Locator, type Page } from "@playwright/test";
import { buildingBlocksId } from "@/widgets/building-blocks";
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

/** One of the cases side by side, by its label. */
const caseOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("group", { name, exact: true });

const stackIn = (within: Locator, name: string) =>
  within.getByRole("group", { name, exact: true });

const blockIn = (stack: Locator, name: string) =>
  stack.getByRole("listitem").filter({ hasText: new RegExp(`^${name} `) });

/** The steps of a bridge, from the opening amount to the closing one. */
const stepsOn = (page: Page, period: string) =>
  widgetPaneOn(page).getByRole("list", { name: period }).getByRole("listitem");

const stepOn = (page: Page, name: string) =>
  stepsOn(page, "Over the year").filter({
    hasText: new RegExp(`^${name} `),
  });

/** W4's links from the year to the balance sheets. */
const linksOn = (page: Page) =>
  widgetPaneOn(page)
    .getByRole("list", { name: "Where the year lands" })
    .getByRole("listitem");

/** The links lit because their number changed when an amount last moved. */
const litLinksOn = (page: Page) =>
  linksOn(page).and(page.locator("[data-link-lit]"));

const lit = (amount: Locator) =>
  expect(amount).toHaveAttribute("data-link-lit");

const unlit = (amount: Locator) =>
  expect(amount).not.toHaveAttribute("data-link-lit");

/** Puts the Student on an idea, as moving on through the Lesson will. */
async function moveTo(email: string, idea: number) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  await sql`
    UPDATE lesson_attempts SET current_idea = ${idea}
    WHERE student_id = (SELECT id FROM people WHERE email = ${email})
  `;
}

/**
 * Brings the Student to one of Lesson 1's ideas, which the Chatbot opens
 * beside its Widget when the page loads.
 */
async function reach(
  { email, page }: { email: string; page: Page },
  idea: number,
  widget: string,
) {
  await page.goto(lessonOne);
  // The Chatbot has opened the Lesson, so the attempt is there to move on.
  await expect(
    page
      .getByRole("log", { name: "Conversation" })
      .getByRole("listitem")
      .first(),
  ).toBeVisible();
  await moveTo(email, idea);
  await page.reload();
  await expect(
    widgetPaneOn(page).getByRole("heading", { name: widget }),
  ).toBeVisible();
}

/**
 * Opens Lesson 1, then asks to be shown one of its Widget briefs by name. The
 * scripted stand-in builds the Widget it has for that brief.
 */
async function askToSee(page: Page, brief: string, widget: string) {
  await page.goto(lessonOne);
  await expect(
    page
      .getByRole("log", { name: "Conversation" })
      .getByRole("listitem")
      .first(),
  ).toBeVisible();
  await page.getByLabel("Ask the Chatbot").fill(`Show me ${brief}`);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(
    widgetPaneOn(page).getByRole("heading", { name: widget }),
  ).toBeVisible();
}

/** Lesson 1's fifth idea, the rules behind the numbers, beside W5. */
const reachWhatItCost = (student: { email: string; page: Page }) =>
  reach(student, 5, "What it cost, or what it might sell for now");

/** Lesson 1's fourth idea, the cash flow statement, beside W4. */
const reachFirstDayToLastDay = (student: { email: string; page: Page }) =>
  reach(student, 4, "First day to last day");

test("W4 at the year's figures: cash goes from 2,000 to 5,500 across the bridge, and both year-end sides stand at 15,500", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // Check the smallest pane with the personal Widget tab strip in place.
  await askToSee(page, "W4", "First day to last day");

  for (const [width, height] of [
    [1366, 650],
    [1080, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        widgetPaneOn(page).evaluate(
          (pane) => pane.scrollHeight - pane.clientHeight,
        ),
      )
      .toBeLessThanOrEqual(1);
  }

  // Money in is a plus and money out a minus, each with what it is made of.
  await expect(stepsOn(page, "Over the year")).toHaveText([
    "Cash at the start 2,000",
    "Cash from operations +12,500 Net income 10,500 Wear added back 2,000",
    "Cash for investing −3,000 Grinder 3,000",
    "Cash for financing −6,000 Loan repaid 1,000 Paid to Maya 5,000",
    "Cash at the end 5,500",
  ]);

  const dayOne = caseOn(page, "Day one");
  await expect(stackIn(dayOne, "Owns").getByRole("listitem")).toHaveText([
    "Cart 4,000",
    "Coffee machine 5,000",
    "Cash 2,000",
  ]);
  await expect(
    stackIn(dayOne, "Owes + what's left").getByRole("listitem"),
  ).toHaveText(["Owes the bank 5,000", "Left for Maya 6,000"]);
  await expect(stackIn(dayOne, "Owns")).toContainText("Total 11,000");
  await expect(stackIn(dayOne, "Owes + what's left")).toContainText(
    "Total 11,000",
  );

  const yearEnd = caseOn(page, "At the year's end");
  await expect(stackIn(yearEnd, "Owns").getByRole("listitem")).toHaveText([
    "Cart 3,000",
    "Coffee machine 4,000",
    "Grinder 3,000",
    "Cash 5,500",
  ]);
  await expect(
    stackIn(yearEnd, "Owes + what's left").getByRole("listitem"),
  ).toHaveText(["Owes the bank 4,000", "Left for Maya 11,500"]);
  await expect(stackIn(yearEnd, "Owns")).toContainText("Total 15,500");
  await expect(stackIn(yearEnd, "Owes + what's left")).toContainText(
    "Total 15,500",
  );
});

test("W4 with the grinder, the repayment and the payment to Maya at zero: cash rises by 12,500, from 2,000 to 14,500, and both sides stand at 21,500", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachFirstDayToLastDay(newStudent);

  await sliderOn(page, "Grinder's price").fill("0");
  await sliderOn(page, "Loan repaid").fill("0");
  await sliderOn(page, "Paid to Maya").fill("0");

  await expect(stepsOn(page, "Over the year")).toHaveText([
    "Cash at the start 2,000",
    "Cash from operations +12,500 Net income 10,500 Wear added back 2,000",
    "Cash for investing 0 Grinder",
    "Cash for financing 0 Loan repaid 0 Paid to Maya 0",
    "Cash at the end 14,500",
  ]);
  await expect(
    linksOn(page).filter({ hasText: /^Change in cash / }),
  ).toHaveText("Change in cash 12,500 lands on Cash");
  const yearEnd = caseOn(page, "At the year's end");
  await expect(blockIn(stackIn(yearEnd, "Owns"), "Cash")).toHaveText(
    "Cash 14,500",
  );
  await expect(stackIn(yearEnd, "Owns")).toContainText("Total 21,500");
  await expect(stackIn(yearEnd, "Owes + what's left")).toContainText(
    "Total 21,500",
  );
});

test("W4: each link lights when its number changes, with the amounts it lands on: profit kept, the grinder, the loan repaid, the payment to Maya, the change in cash", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachFirstDayToLastDay(newStudent);
  const yearEnd = caseOn(page, "At the year's end");
  const owns = stackIn(yearEnd, "Owns");
  const owes = stackIn(yearEnd, "Owes + what's left");

  await expect(linksOn(page)).toHaveText([
    "Profit kept 5,500 lands on Left for Maya",
    "Wear 2,000 lands on Cart, Coffee machine, Wear added back",
    "Grinder bought 3,000 lands on Grinder, Cash for investing",
    "Loan repaid 1,000 lands on Owes the bank, Cash for financing",
    "Paid to Maya 5,000 lands on Cash for financing, Left for Maya",
    "Change in cash 3,500 lands on Cash",
  ]);
  // Nothing is lit before anything moves.
  await expect(widgetPaneOn(page).locator("[data-link-lit]")).toHaveCount(0);

  // More sales: more profit kept, and more cash.
  await sliderOn(page, "Sales").fill("50000");
  await expect(litLinksOn(page)).toHaveText([
    "Profit kept 13,000 lands on Left for Maya",
    "Change in cash 11,000 lands on Cash",
  ]);
  await lit(blockIn(owes, "Left for Maya"));
  await lit(blockIn(owns, "Cash"));
  await unlit(blockIn(owns, "Grinder"));
  await unlit(blockIn(owes, "Owes the bank"));

  // The grinder: the Grinder block, and investing.
  await sliderOn(page, "Grinder's price").fill("0");
  await expect(litLinksOn(page)).toHaveText([
    "Grinder bought 0 lands on Grinder, Cash for investing",
    "Change in cash 14,000 lands on Cash",
  ]);
  await lit(blockIn(owns, "Grinder"));
  await lit(stepOn(page, "Cash for investing"));
  await lit(blockIn(owns, "Cash"));
  await unlit(blockIn(owes, "Left for Maya"));

  // The loan repaid: Owes the bank, and financing.
  await sliderOn(page, "Loan repaid").fill("5000");
  await expect(litLinksOn(page)).toHaveText([
    "Loan repaid 5,000 lands on Owes the bank, Cash for financing",
    "Change in cash 10,000 lands on Cash",
  ]);
  await lit(blockIn(owes, "Owes the bank"));
  await lit(stepOn(page, "Cash for financing"));
  await unlit(blockIn(owns, "Grinder"));
  await unlit(stepOn(page, "Cash for investing"));

  // Paid to Maya: financing, and Left for Maya through the profit kept.
  await sliderOn(page, "Paid to Maya").fill("0");
  await expect(litLinksOn(page)).toHaveText([
    "Profit kept 18,000 lands on Left for Maya",
    "Paid to Maya 0 lands on Cash for financing, Left for Maya",
    "Change in cash 15,000 lands on Cash",
  ]);
  await lit(blockIn(owes, "Left for Maya"));
  await lit(stepOn(page, "Cash for financing"));
  await unlit(blockIn(owes, "Owes the bank"));

  // The Plan fixes wear, so nothing here changes its number.
  await unlit(linksOn(page).filter({ hasText: /^Wear / }));
  await unlit(blockIn(owns, "Cart"));
});

/** A made-up Widget in which wear can move, which W4 keeps fixed. */
function wearThatMoves() {
  const rule = (name: string, ...amounts: unknown[]) => ({
    "@call": name,
    args: { amounts },
  });
  const wearOnEach = { "@path": "/wearOnEach" };
  const wear = rule("add", wearOnEach, wearOnEach);
  const surfaceId = "made-up";
  const components = [
    {
      id: "root",
      component: "Widget",
      title: "Wear that moves",
      children: ["sheet", "year", "links", "wearOnEach"],
    },
    {
      id: "sheet",
      component: "BlockStacks",
      lowest: 0,
      highest: 12000,
      stacks: [
        {
          label: "Owns",
          total: rule("add", 4000, 5000, 2000, rule("subtract", 0, wear)),
          blocks: [
            {
              label: "Cart",
              amount: rule("subtract", 4000, wearOnEach),
              tone: "grey",
            },
            {
              label: "Coffee machine",
              amount: rule("subtract", 5000, wearOnEach),
              tone: "plum",
            },
            { label: "Cash", amount: 2000, tone: "green" },
          ],
        },
      ],
    },
    {
      id: "year",
      component: "Bridge",
      date: "Over the year",
      lowest: 0,
      highest: 16000,
      start: { label: "Cash at the start", amount: 2000, tone: "green" },
      steps: [
        {
          label: "Cash from operations",
          amount: rule("add", 10500, wear),
          parts: [
            { label: "Net income", amount: 10500 },
            { label: "Wear added back", amount: wear },
          ],
          tone: "green",
        },
      ],
      end: {
        label: "Cash at the end",
        amount: rule("add", 2000, 10500, wear),
        tone: "green",
      },
    },
    {
      id: "links",
      component: "Links",
      title: "Where the year lands",
      links: [
        {
          label: "Wear",
          amount: wear,
          landsOn: ["Cart", "Coffee machine", "Wear added back"],
        },
        { label: "Net income", amount: 10500, landsOn: ["Cash"] },
      ],
    },
    {
      id: "wearOnEach",
      component: "AmountSlider",
      label: "Wear on each",
      value: wearOnEach,
      min: 0,
      max: 2000,
      step: 500,
    },
  ];
  return [
    {
      version: "1.0",
      createSurface: { surfaceId, catalogId: buildingBlocksId },
    },
    { version: "1.0", updateComponents: { surfaceId, components } },
    {
      version: "1.0",
      updateDataModel: { surfaceId, path: "/", value: { wearOnEach: 1000 } },
    },
  ];
}

test("a link lights whenever its number changes: with wear made changeable, the wear link lights the Cart, the Coffee machine and the add-back", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The Chatbot's opening, answered with the made-up Widget.
  await page.route(`**${lessonOne}/turn`, async (route) => {
    const reply = await route.fetch();
    await route.fulfill({
      response: reply,
      json: {
        ...(await reply.json()),
        reply: "Here is wear that moves.",
        widget: {
          surfaceId: "made-up",
          messages: wearThatMoves(),
          amounts: { wearOnEach: 1000 },
        },
      },
    });
  });
  await page.goto(lessonOne);
  await expect(
    widgetPaneOn(page).getByRole("heading", { name: "Wear that moves" }),
  ).toBeVisible();
  const owns = stackIn(widgetPaneOn(page), "Owns");

  await sliderOn(page, "Wear on each").fill("1500");

  await expect(litLinksOn(page)).toHaveText([
    "Wear 3,000 lands on Cart, Coffee machine, Wear added back",
  ]);
  await lit(blockIn(owns, "Cart"));
  await lit(blockIn(owns, "Coffee machine"));
  await lit(stepOn(page, "Cash from operations").getByText("Wear added back"));
  await unlit(blockIn(owns, "Cash"));
});

test("W4 with cash at the end below zero: the Cash block drops below the floor, labelled “Overdrawn: the cart would have to borrow”, and both sides still balance", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The blocks are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reachFirstDayToLastDay(newStudent);
  const overdrawn = "Overdrawn: the cart would have to borrow";

  await sliderOn(page, "Grinder's price").fill("6000");
  await sliderOn(page, "Loan repaid").fill("5000");
  await sliderOn(page, "Paid to Maya").fill("10000");

  const yearEnd = caseOn(page, "At the year's end");
  const owns = stackIn(yearEnd, "Owns");
  const owes = stackIn(yearEnd, "Owes + what's left");
  // 2,000 + 12,500 − 6,000 − 15,000 = −6,500.
  await expect(blockIn(owns, "Cash")).toHaveText(`Cash −6,500 ${overdrawn}`);
  await expect(owns).toContainText("Total 6,500");
  await expect(owes).toContainText("Total 6,500");
  await expect(owes.getByRole("listitem")).toHaveText([
    "Owes the bank 0",
    "Left for Maya 6,500",
  ]);
  await expect(stepOn(page, "Cash at the end")).toHaveText(
    `Cash at the end −6,500 ${overdrawn}`,
  );

  // The other blocks stand on the floor; the Cash block hangs beneath it.
  const floor = await owns.getByRole("separator").boundingBox();
  const cash = await blockIn(owns, "Cash").locator("[data-bar]").boundingBox();
  const cart = await blockIn(owns, "Cart").locator("[data-bar]").boundingBox();
  if (!floor || !cash || !cart) throw new Error("Something is missing");
  const zero = floor.y + floor.height;
  expect(cart.y + cart.height).toBeCloseTo(zero, 0);
  expect(cash.y).toBeCloseTo(zero, 0);
  expect(cash.height).toBeGreaterThan(0);

  // Day one is still on the same scale, stretched with it: the same floor, and
  // its 4,000 cart as tall as the year-end 4,000 machine.
  const dayOneOwns = stackIn(caseOn(page, "Day one"), "Owns");
  const dayOneFloor = await dayOneOwns.getByRole("separator").boundingBox();
  const dayOneCart = await blockIn(dayOneOwns, "Cart")
    .locator("[data-bar]")
    .boundingBox();
  const machine = await blockIn(owns, "Coffee machine")
    .locator("[data-bar]")
    .boundingBox();
  if (!dayOneFloor || !dayOneCart || !machine) {
    throw new Error("Day one is missing");
  }
  expect(dayOneFloor.y).toBeCloseTo(floor.y, 0);
  expect(dayOneCart.height).toBeCloseTo(machine.height, 0);

  // On the bridge, cash at the end reaches the other way past the floor.
  const endBar = await stepOn(page, "Cash at the end")
    .locator("[data-bar]")
    .boundingBox();
  const bridgeFloor = await stepOn(page, "Cash at the end")
    .getByRole("separator")
    .boundingBox();
  if (!endBar || !bridgeFloor) throw new Error("The bridge is missing");
  expect(endBar.x + endBar.width).toBeCloseTo(bridgeFloor.x, 0);
  expect(endBar.width).toBeGreaterThan(0);
});

test("W5: at “What it cost” the machine is 4,000 and Left for Maya 11,500; at an estimate of 6,000 Left for Maya is 13,500, and at 1,000 it is 8,500", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachWhatItCost(newStudent);
  const recordedAt = widgetPaneOn(page).getByRole("radiogroup", {
    name: "The coffee machine is recorded at",
  });
  const owns = stackIn(widgetPaneOn(page), "Owns");
  const owes = stackIn(widgetPaneOn(page), "Owes + what's left");

  await expect(
    recordedAt.getByRole("radio", { name: "What it cost" }),
  ).toBeChecked();
  await expect(owns.getByRole("listitem")).toHaveText([
    "Cart 3,000",
    "Coffee machine 4,000",
    "Grinder 3,000",
    "Cash 5,500",
  ]);
  await expect(owes.getByRole("listitem")).toHaveText([
    "Owes the bank 4,000",
    "Left for Maya 11,500",
  ]);

  // At what it cost, the estimate moves nothing.
  await sliderOn(page, "Estimate").fill("6000");
  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine 4,000",
  );
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya 11,500",
  );

  // At today's estimate, Left for Maya moves with it.
  await recordedAt.getByRole("radio", { name: "Today's estimate" }).check();
  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine 6,000",
  );
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya 13,500",
  );
  await expect(owns).toContainText("Total 17,500");
  await expect(owes).toContainText("Total 17,500");

  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith("/amounts") &&
      response.request().postDataJSON()?.amounts?.W5?.estimate === 1000 &&
      response.request().postDataJSON()?.amounts?.W5?.recordedAt ===
        "Today's estimate",
  );
  await sliderOn(page, "Estimate").fill("1000");
  expect((await saved).status()).toBe(204);
  await page.reload();
  await expect(
    recordedAt.getByRole("radio", { name: "Today's estimate" }),
  ).toBeChecked();
  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine 1,000",
  );
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya 8,500",
  );
  await expect(owns).toContainText("Total 12,500");
  await expect(owes).toContainText("Total 12,500");

  await page.getByRole("button", { name: "Save Widget" }).click();
  await expect(page.getByText("Widget saved", { exact: true })).toBeVisible();

  // Back at what it cost, whatever the estimate.
  await recordedAt.getByRole("radio", { name: "What it cost" }).check();
  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine 4,000",
  );
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya 11,500",
  );
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: /Widget/ })
    .click();
  await expect(
    page.getByRole("radio", { name: "Today's estimate" }),
  ).toBeChecked();
  await expect(page.getByRole("slider", { name: "Estimate" })).toHaveValue(
    "1000",
  );
});

test("W6: two carts side by side on one scale; moving what a buyer would pay moves neither balance sheet, and a note says “Recorded at what it cost”", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The blocks are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await askToSee(page, "W6", "Two carts, two machines");
  const carts = [caseOn(page, "Top model"), caseOn(page, "Breaks down often")];

  const sheetsShow = async () => {
    for (const cart of carts) {
      await expect(stackIn(cart, "Owns").getByRole("listitem")).toHaveText([
        "Cart 4,000",
        "Coffee machine 5,000",
        "Cash 2,000",
      ]);
      await expect(
        stackIn(cart, "Owes + what's left").getByRole("listitem"),
      ).toHaveText(["Owes the bank 5,000", "Left for Maya 6,000"]);
      await expect(stackIn(cart, "Owns")).toContainText("Total 11,000");
      await expect(stackIn(cart, "Owes + what's left")).toContainText(
        "Total 11,000",
      );
    }
  };
  await sheetsShow();
  await expect(widgetPaneOn(page)).toContainText("Recorded at what it cost");

  // One scale: the same machine stands as tall, on the same floor, in both.
  const machines = () =>
    Promise.all(
      carts.map((cart) =>
        blockIn(stackIn(cart, "Owns"), "Coffee machine")
          .locator("[data-bar]")
          .boundingBox(),
      ),
    );
  const [top, breaks] = await machines();
  if (!top || !breaks) throw new Error("A machine is missing");
  expect(top.height).toBeGreaterThan(0);
  expect(breaks.height).toBeCloseTo(top.height, 0);
  expect(breaks.y).toBeCloseTo(top.y, 0);

  // Whatever a buyer would pay, from nothing to 10,000, the sheets stay put.
  for (const [topModel, breaksDown] of [
    ["10000", "0"],
    ["0", "10000"],
    ["10000", "10000"],
  ]) {
    await sliderOn(page, "Top model: what a buyer would pay today").fill(
      topModel,
    );
    await sliderOn(
      page,
      "Breaks down often: what a buyer would pay today",
    ).fill(breaksDown);
    await sheetsShow();
  }
  expect(await machines()).toEqual([top, breaks]);
});

/** The lines of one cart's year, top to bottom. */
const linesIn = (cart: Locator) => cart.getByRole("list").getByRole("listitem");

/** One cart's year, as the Plan's table gives it, from its interest down. */
const yearWith = (below: string[], above = "") => [
  `Sales 40,000${above}`,
  `minus Cost of the coffee sold 14,000${above}`,
  `Gross profit 26,000${above}`,
  `minus Pitch rent and permit 8,500${above}`,
  `minus Marketing 1,000${above}`,
  `minus Wear 2,000${above}`,
  `Operating profit 14,500${above}`,
  ...below,
];

test("W7: net income is 10,875 with no loan and 10,500 with the 5,000 loan, operating profit is 14,500 for both, and moving the loan moves only the lines below operating profit", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The bars are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await askToSee(page, "W7", "Two carts, two ways of paying");
  const cartA = caseOn(page, "Cart A: Maya's money only");
  const cartB = caseOn(page, "Cart B: with a loan");
  const cartAsYear = yearWith([
    "minus Interest 0",
    "Taxable income 14,500",
    "minus Tax 3,625",
    "Net income 10,875",
  ]);

  await expect(linesIn(cartA)).toHaveText(cartAsYear);
  await expect(linesIn(cartB)).toHaveText(
    yearWith([
      "minus Interest 500",
      "Taxable income 14,000",
      "minus Tax 3,500",
      "Net income 10,500",
    ]),
  );

  // One scale: the same sales reach as far in both.
  const [salesA, salesB] = await Promise.all(
    [cartA, cartB].map((cart) =>
      linesIn(cart).first().locator("[data-bar]").boundingBox(),
    ),
  );
  if (!salesA || !salesB) throw new Error("A cart's sales are missing");
  expect(salesA.width).toBeGreaterThan(0);
  expect(salesB.width).toBeCloseTo(salesA.width, 0);

  // Doubling the loan moves only what is below operating profit.
  await sliderOn(page, "Loan on cart B").fill("10000");
  await expect(linesIn(cartB)).toHaveText(
    yearWith(
      [
        "minus Interest 1,000",
        "Taxable income 13,500",
        "minus Tax 3,375",
        "Net income 10,125",
      ],
      " unchanged",
    ),
  );
  for (const changed of ["Interest", "Taxable income", "Tax", "Net income"]) {
    await expect(
      linesIn(cartB).filter({ hasText: new RegExp(`^(minus )?${changed} `) }),
    ).toHaveAttribute("data-changed");
  }
  await expect(linesIn(cartA)).toHaveText(cartAsYear);

  // With no loan, cart B is cart A.
  await sliderOn(page, "Loan on cart B").fill("0");
  await expect(linesIn(cartB)).toHaveText(
    yearWith(
      [
        "minus Interest 0",
        "Taxable income 14,500",
        "minus Tax 3,625",
        "Net income 10,875",
      ],
      " unchanged",
    ),
  );
});

test("the bridge, the links, the two-way switch and the side by side move with no call to the Chatbot, counted at the route", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  const turns: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === `${lessonOne}/turn`) {
      turns.push("turn");
    }
  });

  // Opening the Lesson, then the cash flow idea, which builds W4.
  await reachFirstDayToLastDay(newStudent);
  expect(turns).toHaveLength(2);
  await sliderOn(page, "Sales").fill("60000");
  await sliderOn(page, "Grinder's price").fill("6000");
  await sliderOn(page, "Loan repaid").fill("5000");
  await sliderOn(page, "Paid to Maya").fill("10000");
  // Net income 25,500: 2,000 + 27,500 − 6,000 − 15,000 = 8,500.
  await expect(stepOn(page, "Cash at the end")).toHaveText(
    "Cash at the end 8,500",
  );
  await expect(
    linksOn(page).filter({ hasText: /^Change in cash / }),
  ).toHaveText("Change in cash 6,500 lands on Cash");
  expect(turns).toHaveLength(2);

  // Opening the next idea builds W5.
  await reachWhatItCost(newStudent);
  expect(turns).toHaveLength(3);
  await widgetPaneOn(page)
    .getByRole("radio", { name: "Today's estimate" })
    .check();
  await sliderOn(page, "Estimate").fill("8000");
  await expect(
    blockIn(stackIn(widgetPaneOn(page), "Owes + what's left"), "Left for Maya"),
  ).toHaveText("Left for Maya 15,500");
  expect(turns).toHaveLength(3);

  // Asking to be shown each of the two side by side.
  await askToSee(page, "W6", "Two carts, two machines");
  expect(turns).toHaveLength(4);
  await sliderOn(page, "Top model: what a buyer would pay today").fill("9000");
  await expect(
    sliderOn(page, "Top model: what a buyer would pay today"),
  ).toHaveValue("9000");
  expect(turns).toHaveLength(4);

  await askToSee(page, "W7", "Two carts, two ways of paying");
  expect(turns).toHaveLength(5);
  await sliderOn(page, "Loan on cart B").fill("8000");
  // Interest 800, so taxable income 13,700 and tax 3,425.
  await expect(
    caseOn(page, "Cart B: with a loan")
      .getByRole("listitem")
      .filter({ hasText: /^Net income / }),
  ).toHaveText("Net income 10,275");
  expect(turns).toHaveLength(5);
});
