import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { enterAs, rowOf, stateOf, test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lessons = [
  "What a company owns, owes and earns",
  "How profit is counted",
  'The rest of the income statement: interest, one-offs and "adjusted" profit',
  "Real income statements, from young company to old",
  "The balance sheet: what is recorded and what is missing",
  "Real balance sheets, from young company to old",
  "The cash flow statement: where the cash went",
  "Real cash flows: when profit is not cash",
  "Taxes and stock pay: where profit and cash part",
  "Leases and research: hidden debt, hidden investment",
  "Margins and returns: is it a good business?",
  "Efficiency, debt and safety: can it grow and survive?",
];

const lessonOne = "/accounting-101/1";

/** What the scripted stand-in says when it opens Lesson 1. */
const opening =
  "Scripted reply 1: opening idea 1, “A company, and who pays for it”.";

const conversationOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" });

/** Everything said on this page, oldest first. */
const saidOn = (page: Page) => conversationOn(page).getByRole("listitem");

async function ask(page: Page, question: string) {
  await page.getByLabel("Ask the Chatbot").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
}

/** What the test copy holds for one person's attempt at Lesson 1. */
async function savedFor(email: string) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  const attempts = await sql`
    SELECT attempt.id, attempt.current_idea, plan.topic, plan.lesson, plan.markdown
    FROM lesson_attempts AS attempt
    JOIN people ON people.id = attempt.student_id
    JOIN lesson_plan_versions AS plan ON plan.id = attempt.plan_version_id
    WHERE people.email = ${email}
  `;
  const exchanges = await sql`
    SELECT exchange.idea, exchange.did, exchange.reply
    FROM exchanges AS exchange
    WHERE exchange.attempt_id = ANY(${attempts.map(({ id }) => id)}::uuid[])
    ORDER BY exchange.place
  `;
  return { attempts, exchanges };
}

test("the Topic page lists the 12 Lessons by name in order, with Lesson 1 open and the rest closed", async ({
  page,
}) => {
  await enterAs(page, "student@example.test");

  const listed = page
    .getByRole("list", { name: "Lessons" })
    .getByRole("listitem");
  await expect(listed).toHaveCount(12);
  await expect(listed).toContainText(lessons);

  await expect(
    listed.first().getByRole("link", { name: lessons[0] }),
  ).toBeVisible();
  await expect(listed.first()).toContainText("Next");
  await expect(listed.last()).toContainText("This Lesson is not ready yet.");
  for (const closed of await listed.all().then((all) => all.slice(1))) {
    await expect(closed).toContainText("Closed");
    await expect(closed.getByRole("link")).toHaveCount(0);
  }
});

test("a closed Lesson stays closed, even to its direct address", async ({
  page,
}) => {
  await enterAs(page, "student@example.test");

  for (const closed of [2, 12]) {
    await page.goto(`/accounting-101/${closed}`);
    await expect(page).toHaveURL("/accounting-101");
  }

  // Nor does the Chatbot take a turn in one.
  const turn = await page.request.post("/accounting-101/2/turn", {
    data: { did: { kind: "opened" } },
  });
  expect(turn.status()).toBe(404);

  // An address that names no Lesson leads nowhere.
  const response = await page.goto("/accounting-101/13");
  expect(response?.status()).toBe(404);
});

test("on opening Lesson 1, the Chatbot speaks first", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.getByRole("link", { name: lessons[0] }).click();
  await expect(page).toHaveURL("/accounting-101/1");

  // The Student types nothing: the opening arrives by itself.
  await expect(page.getByRole("log", { name: "Conversation" })).toContainText(
    "Scripted reply 1: opening idea 1, “A company, and who pays for it”.",
  );
  await expect(page.getByText("Idea 1 of 5")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A company, and who pays for it" }),
  ).toBeVisible();
});

test("a typed message gets an answer", async ({ newStudent }) => {
  const { page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveText([`Chatbot: ${opening}`]);

  await ask(page, "What is equity?");

  await expect(saidOn(page)).toHaveText([
    `Chatbot: ${opening}`,
    "You: What is equity?",
    "Chatbot: Scripted reply 2: you said “What is equity?”.",
  ]);
});

test("a fresh browser shows the same conversation and position, with no second opening", async ({
  enterAsSomeoneNew,
  newStudent,
}) => {
  await newStudent.page.goto(lessonOne);
  await expect(saidOn(newStudent.page)).toHaveCount(1);
  await ask(newStudent.page, "What is equity?");
  await expect(saidOn(newStudent.page)).toHaveCount(3);

  // The same Student, on another device.
  const { page } = await enterAsSomeoneNew({ email: newStudent.email });
  await page.goto(lessonOne);

  await expect(page.getByText("Idea 1 of 5")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A company, and who pays for it" }),
  ).toBeVisible();
  await expect(saidOn(page)).toHaveText([
    `Chatbot: ${opening}`,
    "You: What is equity?",
    "Chatbot: Scripted reply 2: you said “What is equity?”.",
  ]);
  // Asking the server outright for a second opening gets none.
  const second = await page.request.post(`${lessonOne}/turn`, {
    data: { did: { kind: "opened" } },
  });
  expect(second.status()).toBe(409);
  // The stand-in numbers each reply by the conversation it was given. A third
  // reply to the next question means nothing was said in between.
  await ask(page, "And debt?");
  await expect(saidOn(page).last()).toHaveText(
    "Chatbot: Scripted reply 3: you said “And debt?”.",
  );
  await expect(saidOn(page)).toHaveCount(5);
});

test("the attempt records the Plan version it started on, and each exchange what the Student did and the actual reply", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  await ask(page, "What is equity?");
  await expect(saidOn(page)).toHaveCount(3);

  const { attempts, exchanges } = await savedFor(email);

  expect(attempts).toMatchObject([
    {
      current_idea: 1,
      topic: "accounting-101",
      lesson: 1,
      markdown: readFileSync(
        "docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md",
        "utf8",
      ),
    },
  ]);
  expect(exchanges).toEqual([
    { idea: 1, did: { kind: "opened" }, reply: opening },
    {
      idea: 1,
      did: { kind: "said", words: "What is equity?" },
      reply: "Scripted reply 2: you said “What is equity?”.",
    },
  ]);
});

test("a second Student cannot read the first Student's conversation", async ({
  anotherStudent,
  newStudent,
}) => {
  const mine = [
    `Chatbot: ${opening}`,
    "You: What is equity?",
    "Chatbot: Scripted reply 2: you said “What is equity?”.",
  ];
  await newStudent.page.goto(lessonOne);
  await expect(saidOn(newStudent.page)).toHaveCount(1);
  await ask(newStudent.page, "What is equity?");
  await expect(saidOn(newStudent.page)).toHaveText(mine);

  // The second Student gets a conversation of their own, opened for them, and
  // their turns hand back nothing of the first Student's.
  await anotherStudent.page.goto(lessonOne);
  await expect(saidOn(anotherStudent.page)).toHaveText([`Chatbot: ${opening}`]);
  await ask(anotherStudent.page, "What is debt?");
  await expect(saidOn(anotherStudent.page)).toHaveText([
    `Chatbot: ${opening}`,
    "You: What is debt?",
    "Chatbot: Scripted reply 2: you said “What is debt?”.",
  ]);

  // The first Student's is as they left it.
  await newStudent.page.reload();
  await expect(saidOn(newStudent.page)).toHaveText(mine);
});

for (const [who, email] of [
  ["awaiting approval", "awaiting@example.test"],
  ["removed", "removed@example.test"],
]) {
  test(`a person ${who} is refused the Lesson page and the turn`, async ({
    page,
  }) => {
    await enterAs(page, email);

    await page.goto(lessonOne);
    await expect(page).toHaveURL("/waiting");

    const turn = await page.request.post(`${lessonOne}/turn`, {
      data: { did: { kind: "opened" } },
      maxRedirects: 0,
    });
    expect(turn.status()).toBe(307);
    expect(turn.headers().location).toBe("/waiting");
    expect((await savedFor(email)).attempts).toEqual([]);
  });
}

test("a Student removed with the Lesson open is refused at their next message", async ({
  newStudent,
  ownerPage,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  await ownerPage.goto("/admin");
  await rowOf(ownerPage, email).getByRole("button", { name: "Remove" }).click();
  await expect(stateOf(ownerPage, email)).toHaveText("Removed");

  await ask(page, "What is equity?");
  await expect(page).toHaveURL("/waiting");
  expect((await savedFor(email)).exchanges).toHaveLength(1);
});

test("the two panes hold at about 1366 × 650, and only the conversation scrolls", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  const screen = { width: 1366, height: 650 };
  await page.setViewportSize(screen);
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  // More conversation than the pane can show at once.
  for (const asked of [1, 2, 3, 4, 5, 6]) {
    await ask(page, `Question ${asked}: what does a company own and owe?`);
    await expect(saidOn(page)).toHaveCount(1 + 2 * asked);
  }

  // The Chatbot takes 48% of the width and the Widget 52%, side by side.
  const chatbot = await page
    .getByRole("region", { name: "Chatbot" })
    .boundingBox();
  const widget = await page
    .getByRole("region", { name: "Widget" })
    .boundingBox();
  if (!chatbot || !widget) throw new Error("A pane is missing");
  expect(chatbot.x).toBe(0);
  expect(chatbot.width / screen.width).toBeCloseTo(0.48, 2);
  expect(widget.x).toBeCloseTo(chatbot.width, 0);
  expect(widget.width / screen.width).toBeCloseTo(0.52, 2);
  for (const pane of [chatbot, widget]) {
    expect(pane.y + pane.height).toBeCloseTo(screen.height, 0);
  }

  // The screen stays still, and the conversation is what scrolls.
  const scrolls = (element: Element) =>
    element.scrollHeight > element.clientHeight ||
    element.scrollWidth > element.clientWidth;
  expect(await page.locator("html").evaluate(scrolls)).toBe(false);
  expect(await conversationOn(page).evaluate(scrolls)).toBe(true);

  // The newest words and the message box are in view. The first words are a
  // scroll away.
  await expect(saidOn(page).last()).toBeInViewport();
  await expect(page.getByLabel("Ask the Chatbot")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Send" })).toBeInViewport();
  await expect(saidOn(page).first()).not.toBeInViewport();
  await saidOn(page).first().scrollIntoViewIfNeeded();
  await expect(saidOn(page).first()).toBeInViewport();
});
