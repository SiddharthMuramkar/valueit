import { neon } from "@neondatabase/serverless";
import { expect, type Locator, type Page } from "@playwright/test";
import { enterAs, test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lessonOne = "/accounting-101/1";
const turnAddress = `${lessonOne}/turn`;
const amountsAddress = `${lessonOne}/amounts`;
const currentSet = "https://value-it.xyz/building-blocks/readable-charts";
const olderSet = "https://value-it.xyz/building-blocks/1";

const sql = () => neon(process.env.DATABASE_URL ?? "");

const saidOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" }).getByRole("listitem");

const widgetPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget" });

const stackOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("group", { name, exact: true });

const blockIn = (stack: Locator, name: string) =>
  stack.getByRole("listitem").filter({ hasText: new RegExp(`^${name} `) });

const sliderOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("slider", { name, exact: true });

async function ask(page: Page, question: string) {
  await page.getByLabel("Ask the Chatbot").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
}

/** Counts the Lesson turns the page asks for from now on. */
function countTurns(page: Page) {
  const turns: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === turnAddress) turns.push("turn");
  });
  return turns;
}

/** Moves an amount, and waits until the amounts the Student left are saved. */
async function moveAndSave(page: Page, slider: string, to: string) {
  const saved = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === amountsAddress &&
      response.request().postDataJSON()?.amounts &&
      Object.values(
        response.request().postDataJSON().amounts as Record<
          string,
          Record<string, number>
        >,
      ).some((amounts) => Object.values(amounts).includes(Number(to))),
  );
  await sliderOn(page, slider).fill(to);
  expect((await saved).status()).toBe(204);
}

/** Puts the Student on an idea, as moving on through the Lesson will. */
async function moveTo(email: string, idea: number) {
  await sql()`
    UPDATE lesson_attempts SET current_idea = ${idea}
    WHERE student_id = (SELECT id FROM people WHERE email = ${email})
  `;
}

/**
 * Brings the Student to Lesson 1's second idea, the balance sheet, which the
 * Chatbot opens, building W2, when the page loads.
 */
async function reachTheBalanceSheet({
  email,
  page,
}: {
  email: string;
  page: Page;
}) {
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  await moveTo(email, 2);
  await page.reload();
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");
}

/** What the test copy holds for one Student's exchanges, oldest first. */
async function exchangesOf(email: string) {
  return sql()`
    SELECT exchange.did, exchange.amounts, exchange.reply,
           exchange.reply_as_written, exchange.amounts_set
    FROM exchanges AS exchange
    JOIN lesson_attempts AS attempt ON attempt.id = exchange.attempt_id
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
    ORDER BY exchange.place
  `;
}

/** The Widgets the test copy holds for one Student. */
async function widgetsOf(email: string) {
  return sql()`
    SELECT widget.surface_id, widget.messages, widget.amounts
    FROM widgets AS widget
    JOIN lesson_attempts AS attempt ON attempt.id = widget.attempt_id
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
    ORDER BY widget.built_at
  `;
}

/**
 * The made-up Widget from the prototype's check: Maya's own 1,000 bought a
 * 600 cart and kept 400 as cash, and the bank loan buys equipment of the same
 * amount. Both sides stand at 1,000 plus the loan.
 */
function madeUpBalanceSheet(catalogId: string) {
  const loan = { "@path": "/loan" };
  const add = (...amounts: unknown[]) => ({
    "@call": "add",
    args: { amounts },
  });
  const surfaceId = "MadeUp";
  return [
    { version: "1.0", createSurface: { surfaceId, catalogId } },
    {
      version: "1.0",
      updateComponents: {
        surfaceId,
        components: [
          {
            id: "root",
            component: "Widget",
            title: "Where the money comes from",
            children: ["sheet", "loan"],
          },
          {
            id: "sheet",
            component: "BlockStacks",
            lowest: 0,
            highest: 2000,
            stacks: [
              {
                label: "Assets",
                total: add(400, 600, loan),
                blocks: [
                  { label: "Cash", amount: 400, tone: "green" },
                  { label: "Cart", amount: 600, tone: "grey" },
                  { label: "Equipment", amount: loan, tone: "plum" },
                ],
              },
              {
                label: "Liabilities + equity",
                total: add(loan, 1000),
                blocks: [
                  { label: "Bank loan", amount: loan, tone: "rust" },
                  { label: "Owner's equity", amount: 1000, tone: "royal" },
                ],
              },
            ],
          },
          {
            id: "loan",
            component: "AmountSlider",
            label: "Bank loan",
            value: loan,
            min: 0,
            max: 800,
            step: 100,
          },
        ],
      },
    },
    {
      version: "1.0",
      updateDataModel: { surfaceId, path: "/", value: { loan: 400 } },
    },
  ];
}

/** Saves a Widget with the Student's attempt, as a turn that built it would. */
async function saveWidgetFor(
  email: string,
  messages: unknown,
  amounts: Record<string, number> = {},
) {
  await sql()`
    INSERT INTO widgets (attempt_id, surface_id, messages, amounts)
    SELECT attempt.id, 'MadeUp', ${JSON.stringify(messages)}::jsonb,
           ${JSON.stringify(amounts)}::jsonb
    FROM lesson_attempts AS attempt
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
  `;
}

/** Opens Lesson 1 for a new Student with the made-up Widget saved beside it. */
async function openWithTheMadeUpWidget(
  { email, page }: { email: string; page: Page },
  catalogId = currentSet,
) {
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  await saveWidgetFor(email, madeUpBalanceSheet(catalogId), { loan: 400 });
  await page.reload();
}

test("the check carried from the prototype: loan at 600, the Chatbot reads it and sets 800, both sides 1,800; reopened, 800 and both 1,800; the loan at 700 gives 1,700 with no AI call", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await openWithTheMadeUpWidget(newStudent);
  const assets = stackOn(page, "Assets");
  const owes = stackOn(page, "Liabilities + equity");
  await expect(assets).toContainText("Total 1,400");

  // Hold the earlier save. The turn must read 600 and persist its own 800
  // after that write, even on a slow connection.
  const saveStarted = Promise.withResolvers<void>();
  const allowSave = Promise.withResolvers<void>();
  await page.route(
    `**${amountsAddress}`,
    async (route) => {
      saveStarted.resolve();
      await allowSave.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await sliderOn(page, "Bank loan").fill("600");
  await expect(assets).toContainText("Total 1,600");
  await saveStarted.promise;
  const requests = countTurns(page);
  await ask(page, "What is the bank loan now? Set loan to 800");
  await expect(page.getByText("The Chatbot is thinking")).toBeVisible();
  expect(requests).toHaveLength(0);
  allowSave.resolve();

  await expect(saidOn(page)).toHaveText([
    "Chatbot: Scripted reply 1: opening idea 1, “A company, and who pays for it”.",
    "You: What is the bank loan now? Set loan to 800",
    "Chatbot: Scripted reply 2: you said “What is the bank loan now? Set loan to 800”. It was given MadeUp’s amounts: loan 600.",
    "The Chatbot set Bank loan to 800.",
  ]);
  await expect(sliderOn(page, "Bank loan")).toHaveValue("800");
  await expect(assets).toContainText("Total 1,800");
  await expect(owes).toContainText("Total 1,800");
  expect((await exchangesOf(email))[1].amounts).toEqual({
    MadeUp: { loan: 600 },
  });

  await page.reload();

  await expect(sliderOn(page, "Bank loan")).toHaveValue("800");
  await expect(assets).toContainText("Total 1,800");
  await expect(owes).toContainText("Total 1,800");
  await expect(assets.getByRole("listitem")).toHaveText([
    "Cash 400",
    "Cart 600",
    "Equipment 800",
  ]);
  await expect(blockIn(owes, "Owner's equity")).toHaveText(
    "Owner's equity 1,000",
  );
  await expect(saidOn(page).last()).toHaveText(
    "The Chatbot set Bank loan to 800.",
  );

  const turns = countTurns(page);
  await sliderOn(page, "Bank loan").fill("700");

  await expect(assets).toContainText("Total 1,700");
  await expect(owes).toContainText("Total 1,700");
  expect(turns).toEqual([]);
  expect(await exchangesOf(email)).toHaveLength(2);
});

test("the Student sets an amount and asks; the saved exchange holds the amounts the Chatbot was given", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await reachTheBalanceSheet(newStudent);

  await sliderOn(page, "Bank loan").fill("8000");
  await sliderOn(page, "Maya's own money").fill("7000");
  await ask(page, "What is equity?");

  await expect(saidOn(page).last()).toHaveText(
    "Chatbot: Scripted reply 3: you said “What is equity?”. It was given W2’s amounts: loan 8000, mayasMoney 7000, valueLost 0.",
  );
  const asked = (await exchangesOf(email))[2];
  expect(asked.did).toEqual({ kind: "said", words: "What is equity?" });
  expect(asked.amounts).toEqual({
    W2: { loan: 8000, mayasMoney: 7000, valueLost: 0 },
  });
});

test("a scripted reply sets an amount: the blocks move, the linked figures follow, and a line says what the Chatbot did", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const owns = stackOn(page, "Owns");
  const owes = stackOn(page, "Owes + what's left");

  await ask(page, "Set loan to 8000");

  await expect(saidOn(page).last()).toHaveText(
    "The Chatbot set Bank loan to 8,000.",
  );
  await expect(sliderOn(page, "Bank loan")).toHaveValue("8000");
  await expect(blockIn(owes, "Owes the bank")).toHaveText(
    "Owes the bank debt 8,000",
  );
  await expect(blockIn(owns, "Coffee machine")).toHaveText(
    "Coffee machine fixed asset 8,000",
  );
  await expect(owns).toContainText("Total 14,000");
  await expect(owes).toContainText("Total 14,000");
  // What the Chatbot set is saved with the Widget.
  expect(
    (await widgetsOf(email)).find((row) => row.surface_id === "W2")?.amounts,
  ).toEqual({
    loan: 8000,
    mayasMoney: 6000,
    valueLost: 0,
  });
});

for (const [attempt, asked] of [
  ["setting an amount above its range", "Set loan to 9000"],
  ["setting an amount between its steps", "Set loan to 7500"],
  ["setting a fixed figure", "Set cart to 6000"],
  ["setting a worked-out figure", "Set owns to 20000"],
  ["rewriting a fixed figure", "Replace Cart with 6000"],
  ["rewriting a worked-out figure", "Replace Left for Maya with 9000"],
]) {
  test(`a try at ${attempt} changes nothing on screen`, async ({
    newStudent,
  }) => {
    const { email, page } = newStudent;
    await reachTheBalanceSheet(newStudent);
    const owns = stackOn(page, "Owns");
    const owes = stackOn(page, "Owes + what's left");
    const before = await widgetPaneOn(page).textContent();

    await ask(page, asked);

    // The words arrive, and nothing else does.
    await expect(saidOn(page).last()).toHaveText(
      `Chatbot: Scripted reply 3: you said “${asked}”. It was given W2’s amounts: loan 5000, mayasMoney 6000, valueLost 0.`,
    );
    await expect(page.getByText("The Chatbot set")).toHaveCount(0);
    expect(await widgetPaneOn(page).textContent()).toBe(before);
    await expect(sliderOn(page, "Bank loan")).toHaveValue("5000");
    await expect(blockIn(owns, "Cart")).toHaveText("Cart fixed asset 4,000");
    await expect(blockIn(owes, "Left for Maya")).toHaveText(
      "Left for Maya equity 6,000",
    );
    expect(
      (await widgetsOf(email)).find((row) => row.surface_id === "W2")?.amounts,
    ).toEqual({
      loan: 5000,
      mayasMoney: 6000,
      valueLost: 0,
    });
    // The reply as written still holds what the Chatbot tried.
    expect((await exchangesOf(email))[2].reply_as_written).toContain(
      "<a2ui-json>",
    );
  });
}

test("reopening the Lesson shows the Widget with the Student's amounts, its fixed figures and working controls, with no AI call", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  await moveAndSave(page, "Bank loan", "8000");

  const turns = countTurns(page);
  await page.reload();

  const owns = stackOn(page, "Owns");
  const owes = stackOn(page, "Owes + what's left");
  await expect(sliderOn(page, "Bank loan")).toHaveValue("8000");
  await expect(owns).toContainText("Total 14,000");
  await expect(blockIn(owns, "Cart")).toHaveText("Cart fixed asset 4,000");
  await expect(blockIn(owes, "Left for Maya")).toHaveText(
    "Left for Maya equity 6,000",
  );
  await sliderOn(page, "Maya's own money").fill("8000");
  await expect(blockIn(owns, "Cash")).toHaveText("Cash current asset 4,000");
  expect(turns).toEqual([]);
});

test("a saved Widget carries the name of its Building block set, and one saved under an older name still opens", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const w2 = (await widgetsOf(email)).find((row) => row.surface_id === "W2");
  expect(w2?.messages[0].createSurface.catalogId).toBe(currentSet);

  // The made-up Widget, saved under the set's older name, built after W2.
  await saveWidgetFor(email, madeUpBalanceSheet(olderSet), { loan: 300 });
  await page.reload();

  await expect(sliderOn(page, "Bank loan")).toHaveValue("300");
  await expect(stackOn(page, "Assets")).toContainText("Total 1,300");
  // The old drawing carries its words inside the painted segment.
  await expect(stackOn(page, "Assets").getByRole("listitem").first()).toHaveCSS(
    "position",
    "absolute",
  );
  await sliderOn(page, "Bank loan").fill("500");
  await expect(stackOn(page, "Liabilities + equity")).toContainText(
    "Total 1,500",
  );
});

test("a cash bridge saved with the earlier set keeps the written amount of its only part", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  const surfaceId = "MadeUp";
  await saveWidgetFor(email, [
    {
      version: "1.0",
      createSurface: {
        surfaceId,
        catalogId: "https://value-it.xyz/building-blocks/5",
      },
    },
    {
      version: "1.0",
      updateComponents: {
        surfaceId,
        components: [
          {
            id: "root",
            component: "Widget",
            title: "Opening the stand",
            children: ["bridge"],
          },
          {
            id: "bridge",
            component: "Bridge",
            lowest: 0,
            highest: 2000,
            start: { label: "Opening cash", tone: "grey", amount: 0 },
            steps: [
              {
                label: "Cash in",
                tone: "green",
                amount: 500,
                parts: [{ label: "From Maya", amount: 500 }],
              },
            ],
            end: { label: "Closing cash", tone: "royal", amount: 500 },
          },
        ],
      },
    },
  ]);
  await page.reload();
  await expect(
    widgetPaneOn(page).getByRole("listitem").filter({ hasText: "Cash in" }),
  ).toHaveText("Cash in +500 From Maya 500");
});

for (const [failing, broken] of [
  [
    "names a Building block set ValueIt does not know",
    madeUpBalanceSheet("https://value-it.xyz/building-blocks/99"),
  ],
  [
    "uses a block that is not in the set",
    // A2UI's standard Text in place of the stacks.
    JSON.parse(
      JSON.stringify(madeUpBalanceSheet(currentSet)).replace(
        '"component":"BlockStacks"',
        '"component":"Text"',
      ),
    ),
  ],
] as const) {
  test(`a saved Widget that ${failing} fails the check on loading and is not shown`, async ({
    newStudent,
  }) => {
    const { email, page } = newStudent;
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveCount(1);
    await saveWidgetFor(email, broken);
    const turns = countTurns(page);

    await page.reload();

    await expect(saidOn(page)).toHaveCount(1);
    await expect(widgetPaneOn(page).getByRole("heading")).toHaveText(
      "Who paid for the cart",
    );
    await expect(widgetPaneOn(page).getByRole("slider")).toHaveCount(2);
    expect(turns).toEqual([]);
  });
}

test("a saved Widget whose amount is one its slider cannot hold fails the check on loading and is not shown", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  await saveWidgetFor(email, madeUpBalanceSheet(currentSet), { loan: 5000 });

  await page.reload();

  await expect(saidOn(page)).toHaveCount(1);
  await expect(widgetPaneOn(page).getByRole("heading")).toHaveText(
    "Who paid for the cart",
  );
});

for (const [who, email] of [
  ["awaiting approval", "awaiting@example.test"],
  ["removed", "removed@example.test"],
]) {
  test(`a person ${who} is refused when saving the amounts on a Widget`, async ({
    page,
  }) => {
    await enterAs(page, email);

    const left = await page.request.post(amountsAddress, {
      data: { amounts: { W2: { loan: 1000 } } },
      maxRedirects: 0,
    });

    expect(left.status()).toBe(307);
    expect(left.headers().location).toBe("/waiting");
  });
}

test("a second Student cannot open the first Student's saved Widget, nor change its amounts", async ({
  anotherStudent,
  newStudent,
}) => {
  await reachTheBalanceSheet(newStudent);
  await moveAndSave(newStudent.page, "Bank loan", "8000");

  // The second Student's page shows no Widget of the first Student's.
  const { page } = anotherStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  await expect(widgetPaneOn(page).getByRole("heading")).toHaveText(
    "Who paid for the cart",
  );
  // Asking the server outright, with the first Student's Widget named, reaches nothing of it.
  const left = await page.request.post(amountsAddress, {
    data: { amounts: { W2: { loan: 1000 } } },
  });
  expect(left.status()).toBe(204);
  const turn = await page.request.post(turnAddress, {
    data: {
      did: { kind: "said", words: "Set mayasMoney to 0" },
      amounts: { W2: { loan: 2000 } },
    },
  });
  expect(await turn.json()).toMatchObject({ amountsSet: [] });
  expect((await exchangesOf(anotherStudent.email))[1].amounts).toEqual({
    W1: { loan: 5000, price: 11000 },
  });

  // The second Student's own balance sheet starts where the Plan says.
  await moveTo(anotherStudent.email, 2);
  await page.reload();
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");
  await expect(sliderOn(page, "Bank loan")).toHaveValue("5000");

  // The first Student's is as they left it.
  expect(
    (await widgetsOf(newStudent.email)).find((row) => row.surface_id === "W2")
      ?.amounts,
  ).toMatchObject({
    loan: 8000,
  });
  await newStudent.page.reload();
  await expect(sliderOn(newStudent.page, "Bank loan")).toHaveValue("8000");
});

test("each saved exchange holds what the Student did, the Widget's amounts and the actual reply, enough to try it again", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  await sliderOn(page, "Bank loan").fill("3000");
  await ask(page, "Set loan to 8000");
  await expect(saidOn(page).last()).toHaveText(
    "The Chatbot set Bank loan to 8,000.",
  );

  const [, opening, asked] = await exchangesOf(email);
  // The opening built W2: its reply as written holds the whole Widget.
  expect(opening.did).toEqual({ kind: "opened" });
  expect(opening.amounts).toEqual({ W1: { loan: 5000, price: 11000 } });
  expect(opening.reply_as_written).toContain('"surfaceId":"W2"');
  expect(asked).toEqual({
    did: { kind: "said", words: "Set loan to 8000" },
    amounts: { W2: { loan: 3000, mayasMoney: 6000, valueLost: 0 } },
    reply:
      "Scripted reply 3: you said “Set loan to 8000”. It was given W2’s amounts: loan 3000, mayasMoney 6000, valueLost 0.",
    reply_as_written: `Scripted reply 3: you said “Set loan to 8000”. It was given W2’s amounts: loan 3000, mayasMoney 6000, valueLost 0.
<a2ui-json>
[{"version":"1.0","updateDataModel":{"surfaceId":"W2","path":"/loan","value":8000}}]
</a2ui-json>`,
    amounts_set: [
      { widget: "W2", amount: "loan", label: "Bank loan", to: 8000 },
    ],
  });
});

test("a Widget built for the Student keeps its own amounts and checked pieces across tabs and reopening", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  await moveAndSave(page, "Bank loan", "7000");
  await ask(page, "Show me another balance sheet");
  const personal = page.getByRole("tab", { name: /Built for you/ });
  const lesson = page.getByRole("tab", { name: /The cart's balance sheet/ });
  await expect(personal).toHaveAttribute("aria-selected", "true");
  // The selected tab already displays the title. The heading still identifies
  // the chart to a Student navigating by headings.
  const heading = page.getByRole("tabpanel").getByRole("heading").first();
  expect((await heading.boundingBox())?.height).toBeLessThanOrEqual(1);

  await moveAndSave(page, "Bank loan", "3000");
  await lesson.click();
  await expect(sliderOn(page, "Bank loan")).toHaveValue("7000");
  await personal.click();
  await expect(sliderOn(page, "Bank loan")).toHaveValue("3000");
  await ask(page, "Add a button to explain this balance sheet");
  const explain = page.getByRole("button", {
    name: "Explain this balance sheet",
  });
  await expect(explain).toBeVisible();
  const turns = countTurns(page);
  await moveAndSave(page, "Bank loan", "4000");
  expect(turns).toHaveLength(0);
  await explain.click();
  await expect(saidOn(page).last()).toContainText("Explain this balance sheet");
  expect(turns).toHaveLength(1);
  await ask(page, "Act out a Widget that fails its check twice");
  await expect(saidOn(page).last()).toContainText("Scripted reply");
  await expect(page.getByRole("tab")).toHaveCount(2);
  await page.reload();
  await expect(personal).toHaveAttribute("aria-selected", "true");
  await expect(explain).toBeVisible();
  await expect(sliderOn(page, "Bank loan")).toHaveValue("4000");
  await lesson.click();
  await expect(sliderOn(page, "Bank loan")).toHaveValue("7000");
  await personal.click();
  await page.getByRole("button", { name: "Save Widget" }).click();
  await expect(page.getByText("Widget saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: /Widget/ })
    .click();
  await expect(page.getByRole("slider", { name: "Bank loan" })).toHaveValue(
    "4000",
  );
  await expect(explain).toBeDisabled();
});
