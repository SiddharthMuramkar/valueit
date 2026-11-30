import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

// The scripted stand-in titles each Widget a message acts out with the call of
// the turn that built it: "(call 2)" is the one repair a turn may ask for.

const lessonOne = "/accounting-101/1";
const turnAddress = `${lessonOne}/turn`;

const conversationOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" });

const widgetPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget" });

const titleOn = (page: Page) => widgetPaneOn(page).getByRole("heading");

const stackOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("group", { name, exact: true });

const sliderOn = (page: Page, name: string) =>
  widgetPaneOn(page).getByRole("slider", { name, exact: true });

/**
 * Brings the Student to Lesson 1's second idea, the balance sheet, where the
 * Chatbot builds its Widget when the page loads.
 */
async function reachTheBalanceSheet({
  email,
  page,
}: {
  email: string;
  page: Page;
}) {
  await page.goto(lessonOne);
  await expect(conversationOn(page).getByRole("listitem")).toHaveCount(1);
  const sql = neon(process.env.DATABASE_URL ?? "");
  await sql`
    UPDATE lesson_attempts SET current_idea = 2
    WHERE student_id = (SELECT id FROM people WHERE email = ${email})
  `;
  await page.reload();
  await expect(titleOn(page)).toHaveText("The cart's balance sheet");
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");
}

/** The model jobs and models of the usage records written for one person, oldest first. */
async function usageOf(email: string) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  return sql`
    SELECT usage.job, usage.model
    FROM usage_records AS usage
    JOIN people ON people.id = usage.student_id
    WHERE people.email = ${email}
    ORDER BY usage.called_at
  `;
}

/** Sends a message, and returns what the turn sent back to the browser, as sent. */
async function ask(page: Page, words: string) {
  const turn = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === turnAddress &&
      response.request().method() === "POST",
  );
  await page.getByLabel("Ask the Chatbot").fill(words);
  await page.getByRole("button", { name: "Send" }).click();
  const response = await turn;
  expect(response.status()).toBe(200);
  return response.text();
}

test("a Widget that fails its check goes back to the model once: the Student sees only the repaired one, built by the second call", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await reachTheBalanceSheet(newStudent);
  const before = await usageOf(email);

  const sent = await ask(page, "Act out a Widget that fails its check once");

  await expect(conversationOn(page).getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 3: you said “Act out a Widget that fails its check once”. It was given W2’s amounts: loan 5000, mayasMoney 6000, valueLost 0.",
  );
  // The repair was a call of its own, with its own usage record.
  expect((await usageOf(email)).slice(before.length)).toEqual([
    { job: "judge today", model: "gpt-6.2-sol" },
    { job: "teach", model: "gpt-6.2-sol" },
    { job: "teach", model: "gpt-6.2-sol" },
  ]);
  await expect(titleOn(page)).toHaveText("The cart's balance sheet (call 2)");
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");
  // The repaired Widget is the one saved: it is the one that opens again.
  await page.reload();
  await expect(titleOn(page)).toHaveText("The cart's balance sheet (call 2)");
  // The repaired Widget works: its amounts move and their figures follow.
  await expect(stackOn(page, "Owns")).toContainText("Total 11,000");
  await sliderOn(page, "Bank loan").fill("8000");
  await expect(stackOn(page, "Owns")).toContainText("Total 14,000");
  await expect(stackOn(page, "Owes + what's left")).toContainText(
    "Total 14,000",
  );

  // Nothing of the Widget that failed reached the browser.
  expect(sent).not.toContain("(call 1)");
  expect(sent).not.toContain("/cash");
  expect(JSON.parse(sent).widget.messages).toHaveLength(3);
});

test("a Widget that fails its check twice is not shown: the words arrive, the earlier Widget stays and works, and the Student can ask again", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);

  const sent = await ask(page, "Act out a Widget that fails its check twice");

  await expect(conversationOn(page).getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 3: you said “Act out a Widget that fails its check twice”. It was given W2’s amounts: loan 5000, mayasMoney 6000, valueLost 0.",
  );
  // No second repair was asked for: it would have built "(call 3)", whole.
  await expect(titleOn(page)).toHaveText("The cart's balance sheet");
  await sliderOn(page, "Bank loan").fill("8000");
  await expect(stackOn(page, "Owns")).toContainText("Total 14,000");

  // Nothing of either Widget that failed reached the browser.
  expect(sent).not.toContain("(call");
  expect(sent).not.toContain("a2ui");
  expect(JSON.parse(sent)).not.toHaveProperty("widget");

  await ask(page, "What is equity?");
  await expect(conversationOn(page).getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 4: you said “What is equity?”. It was given W2’s amounts: loan 8000, mayasMoney 6000, valueLost 0.",
  );
  await expect(titleOn(page)).toHaveText("The cart's balance sheet");
  await expect(stackOn(page, "Owns")).toContainText("Total 14,000");
});

test("a repair the model does not finish is not shown: the words arrive and the earlier Widget stays", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await reachTheBalanceSheet(newStudent);

  const sent = await ask(page, "Act out a Widget whose repair is cut short");

  await expect(conversationOn(page).getByRole("listitem").last()).toHaveText(
    "Chatbot: Scripted reply 3: you said “Act out a Widget whose repair is cut short”. It was given W2’s amounts: loan 5000, mayasMoney 6000, valueLost 0.",
  );
  await expect(titleOn(page)).toHaveText("The cart's balance sheet");
  expect(sent).not.toContain("(call");
  expect(JSON.parse(sent)).not.toHaveProperty("widget");
});
