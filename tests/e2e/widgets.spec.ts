import { neon } from "@neondatabase/serverless";
import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lessonOne = "/accounting-101/1";
const turnAddress = `${lessonOne}/turn`;

const conversationOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" });

const widgetPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget" });

const stackOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("group", { name, exact: true });

const blockIn = (stack: Locator, name: string) =>
  stack.getByRole("listitem").filter({ hasText: new RegExp(`^${name} `) });

const sliderOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("slider", { name, exact: true });

const numberOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("spinbutton", { name, exact: true });

/** Puts the Student on an idea, as moving on through the Lesson will. */
async function moveTo(email: string, idea: number) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  await sql`
    UPDATE lesson_attempts SET current_idea = ${idea}
    WHERE student_id = (SELECT id FROM people WHERE email = ${email})
  `;
}

/** How many exchanges the test copy holds for one Student. */
async function exchangesSavedFor(email: string) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  const [{ count }] = await sql`
    SELECT count(*)::int AS count
    FROM exchanges
    JOIN lesson_attempts AS attempt ON attempt.id = exchanges.attempt_id
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
  `;
  return count as number;
}

type Student = { email: string; page: Page };

/**
 * Puts the Student on Lesson 1's second idea, the balance sheet, which the
 * Chatbot opens when the page next loads.
 */
async function moveToTheBalanceSheet({ email, page }: Student) {
  await page.goto(lessonOne);
  await expect(conversationOn(page).getByRole("listitem")).toHaveCount(1);
  await moveTo(email, 2);
}

/** Brings the Student to the balance sheet idea, opened by the Chatbot. */
async function reachTheBalanceSheet(student: Student) {
  await moveToTheBalanceSheet(student);
  await student.page.reload();
}

/** Holds back every Lesson turn until `release` is called. */
async function holdTurns(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**${turnAddress}`, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test("opening the balance sheet idea, the Chatbot builds its Widget: two stacks on one scale, level at 11,000 on day one, each block with its group", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The blocks are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reachTheBalanceSheet(newStudent);

  const pane = widgetPaneOn(page);
  await expect(
    pane.getByRole("heading", { name: "The cart's balance sheet" }),
  ).toBeVisible();
  await expect(pane).toContainText("Day one");

  const owns = stackOn(page, "Owns");
  const owes = stackOn(page, "Owes + what's left");
  await expect(owns.getByRole("listitem")).toHaveText([
    "Cart fixed asset 4,000",
    "Coffee machine fixed asset 5,000",
    "Cash current asset 2,000",
  ]);
  await expect(owes.getByRole("listitem")).toHaveText([
    "Owes the bank debt 5,000",
    "Left for Maya equity 6,000",
  ]);
  await expect(owns).toContainText("Total 11,000");
  await expect(owes).toContainText("Total 11,000");

  // One scale: both stacks stand on the same floor and reach the same height.
  const [cart, cash, bank, maya] = await Promise.all(
    [
      blockIn(owns, "Cart"),
      blockIn(owns, "Cash"),
      blockIn(owes, "Owes the bank"),
      blockIn(owes, "Left for Maya"),
    ].map((block) => block.locator("[data-bar]").boundingBox()),
  );
  if (!cart || !cash || !bank || !maya) throw new Error("A block is missing");
  expect(cart.y + cart.height).toBeCloseTo(bank.y + bank.height, 0);
  expect(cash.y).toBeCloseTo(maya.y, 0);
});

test("moving the loan to 8,000 makes both sides 14,000 and leaves Left for Maya at 6,000; Maya's money at 8,000 makes Cash 4,000", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const owns = stackOn(page, "Owns");
  const owes = stackOn(page, "Owes + what's left");
  await expect(owns).toContainText("Total 11,000");

  await sliderOn(page, "Bank loan").fill("8000");

  await expect(owns).toContainText("Total 14,000");
  await expect(owes).toContainText("Total 14,000");
  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine fixed asset 8,000",
  );
  await expect(blockIn(owes, "Owes the bank")).toHaveText(
    "Owes the bank debt 8,000",
  );
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya equity 6,000",
  );

  await sliderOn(page, "Maya's own money").fill("8000");

  await expect(blockIn(owns, "Cash")).toHaveText("Cash current asset 4,000");
});

test("with Maya's money at 4,000 and 5,000 lost on the machine, Left for Maya is 1,000 below zero, drawn below the floor and labelled", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The blocks are measured where they settle, with no movement on the way.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reachTheBalanceSheet(newStudent);
  const owes = stackOn(page, "Owes + what's left");
  await expect(owes).toContainText("Total 11,000");

  await sliderOn(page, "Maya's own money").fill("4000");
  await sliderOn(page, "Value lost on the machine in a breakdown").fill("5000");

  const maya = blockIn(owes, "Left for Maya");
  await expect(maya).toHaveText("Left for Maya equity −1,000 below zero");
  await expect(owes).toContainText("Total 4,000");
  const floor = await owes.getByRole("separator").boundingBox();
  const hanging = await maya.locator("[data-bar]").boundingBox();
  const standing = await blockIn(owes, "Owes the bank")
    .locator("[data-bar]")
    .boundingBox();
  if (!floor || !hanging || !standing) throw new Error("Something is missing");
  // The bank's block stands on the floor; Maya's hangs beneath it.
  const zero = floor.y + floor.height;
  expect(standing.y + standing.height).toBeCloseTo(zero, 0);
  expect(hanging.y).toBeCloseTo(zero, 0);
  expect(hanging.height).toBeGreaterThan(0);
});

test("the value lost can never be more than the machine", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const owns = stackOn(page, "Owns");
  const owes = stackOn(page, "Owes + what's left");
  await expect(owns).toContainText("Total 11,000");

  // A 2,000 machine, and 5,000 asked to be lost on it: only the 2,000 goes.
  await sliderOn(page, "Bank loan").fill("2000");
  await sliderOn(page, "Value lost on the machine in a breakdown").fill("5000");

  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine fixed asset 0",
  );
  await expect(owns).toContainText("Total 6,000");
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya equity 4,000",
  );
  await expect(owes).toContainText("Total 6,000");
});

test("every changeable amount has a slider and a number, and a typed number keeps to the range and the step", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const owes = stackOn(page, "Owes + what's left");

  for (const [amount, startsAt] of [
    ["Bank loan", "5000"],
    ["Maya's own money", "6000"],
    ["Value lost on the machine in a breakdown", "0"],
  ]) {
    await expect(sliderOn(page, amount)).toHaveValue(startsAt);
    await expect(numberOn(page, amount)).toHaveValue(startsAt);
  }

  // Between the steps: to the nearest step, and the slider follows.
  await numberOn(page, "Bank loan").fill("7400");
  await numberOn(page, "Bank loan").press("Enter");
  await expect(numberOn(page, "Bank loan")).toHaveValue("7000");
  await expect(sliderOn(page, "Bank loan")).toHaveValue("7000");
  await expect(blockIn(owes, "Owes the bank")).toHaveText(
    "Owes the bank debt 7,000",
  );

  // Past the top: the top of the range.
  await numberOn(page, "Bank loan").fill("12000");
  await numberOn(page, "Bank loan").press("Enter");
  await expect(numberOn(page, "Bank loan")).toHaveValue("8000");
  await expect(blockIn(owes, "Owes the bank")).toHaveText(
    "Owes the bank debt 8,000",
  );

  // Below the bottom, finished by leaving the box: the bottom of the range.
  await numberOn(page, "Maya's own money").fill("-300");
  await numberOn(page, "Maya's own money").blur();
  await expect(numberOn(page, "Maya's own money")).toHaveValue("4000");
  await expect(sliderOn(page, "Maya's own money")).toHaveValue("4000");

  // A step of 500.
  const lost = "Value lost on the machine in a breakdown";
  await numberOn(page, lost).fill("1200");
  await numberOn(page, lost).press("Enter");
  await expect(numberOn(page, lost)).toHaveValue("1000");
  await expect(sliderOn(page, lost)).toHaveValue("1000");
});

test("moving an amount makes no call to the Chatbot, counted at the route", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");
  const saved = await exchangesSavedFor(email);
  const turns: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === turnAddress) turns.push("turn");
  });

  await sliderOn(page, "Bank loan").fill("8000");
  await sliderOn(page, "Maya's own money").fill("4000");
  await numberOn(page, "Value lost on the machine in a breakdown").fill("2500");
  await numberOn(page, "Value lost on the machine in a breakdown").press(
    "Enter",
  );
  await expect(stackOn(page, "Owns")).toContainText("Total 9,500");

  expect(turns).toEqual([]);
  expect(await exchangesSavedFor(email)).toBe(saved);
});

test("nothing of a Widget shows until it is whole; meanwhile the pane shows the outline and the thinking mark", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  const release = await holdTurns(page);
  await page.goto(lessonOne);

  const pane = widgetPaneOn(page);
  await expect(pane.getByRole("status")).toHaveText(
    "The Chatbot is building the Widget…",
  );
  await expect(page.getByText("The Chatbot is thinking…")).toBeVisible();
  await expect(pane.getByRole("heading")).toHaveCount(0);
  await expect(pane.getByRole("group")).toHaveCount(0);
  await expect(pane.getByRole("slider")).toHaveCount(0);

  release();

  // The moment any of it shows, all of it is there. The idea's Test
  // intuition beneath it lists answers of its own.
  await expect(pane.getByRole("heading")).toBeVisible();
  expect(await pane.getByRole("group").count()).toBe(3);
  expect(await pane.getByRole("article").getByRole("listitem").count()).toBe(8);
  expect(await pane.getByRole("slider").count()).toBe(2);
  expect(await pane.getByRole("spinbutton").count()).toBe(2);
  await expect(pane.getByRole("status")).toHaveCount(0);
  // It arrives with its arrival movement.
  const movements = await pane.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .map((animation) =>
        animation instanceof CSSAnimation ? animation.animationName : "",
      ),
  );
  expect(movements).toContain("widget-arrives");
});

test("while the Chatbot is thinking, the Student can still move amounts on the Widget on screen", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const owns = stackOn(page, "Owns");
  await expect(owns).toContainText("Total 11,000");
  const release = await holdTurns(page);

  await page.getByLabel("Ask the Chatbot").fill("What is equity?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("The Chatbot is thinking…")).toBeVisible();

  await sliderOn(page, "Bank loan").fill("8000");
  await expect(owns).toContainText("Total 14,000");
  await expect(page.getByText("The Chatbot is thinking…")).toBeVisible();

  release();
  await expect(conversationOn(page).getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 3: you said “What is equity?”. It was given W2’s amounts: loan 5000, mayasMoney 6000, valueLost 0.",
  );
  // The answer leaves the Widget as the Student set it.
  await expect(owns).toContainText("Total 14,000");
  await expect(sliderOn(page, "Bank loan")).toHaveValue("8000");
});

test("no standard A2UI piece is visible to the Student: the Widget is drawn from ValueIt's Building blocks only", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const pane = widgetPaneOn(page);
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");

  const a2uiElements = await pane.evaluate((element) => [
    ...new Set(
      [...element.querySelectorAll("*")]
        .map((child) => child.localName)
        .filter((name) => name.startsWith("a2ui-")),
    ),
  ]);
  expect(a2uiElements.sort()).toEqual([
    "a2ui-react-amountslider",
    "a2ui-react-ledgerstacks",
    "a2ui-react-widget",
  ]);
});
