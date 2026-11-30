import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { rowOf, test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lesson = "/accounting-101/1";
const sql = () => neon(process.env.DATABASE_URL ?? "");

async function openBalanceSheet({
  email,
  page,
}: {
  email: string;
  page: Page;
}) {
  await page.goto(lesson);
  await expect(page.getByRole("log")).toContainText("Scripted reply 1");
  await sql()`UPDATE lesson_attempts SET current_idea = 2
    WHERE student_id = (SELECT id FROM people WHERE email = ${email})`;
  await page.reload();
  await expect(page.getByRole("slider", { name: "Bank loan" })).toHaveValue(
    "5000",
  );
}

test("a Widget Note opens with its Lesson and saved amounts, plays without a turn, and keeps its original settings", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await openBalanceSheet(newStudent);
  const loan = page.getByRole("slider", { name: "Bank loan" });
  await loan.fill("8000");
  await page.getByRole("button", { name: "Save Widget" }).click();
  await expect(page.getByText("Widget saved", { exact: true })).toBeVisible();
  await loan.fill("3000");

  const turns: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/turn")) turns.push(request.url());
  });
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /Widget/ }).click();
  await expect(page.getByRole("link", { name: /Lesson 1/ })).toHaveAttribute(
    "href",
    lesson,
  );
  await expect(loan).toHaveValue("8000");
  await expect(
    page.getByRole("group", { name: "Owns", exact: true }),
  ).toContainText("Total 14,000");
  await loan.fill("7000");
  await expect(
    page.getByRole("group", { name: "Owns", exact: true }),
  ).toContainText("Total 13,000");
  await page.reload();
  await expect(loan).toHaveValue("8000");
  expect(turns).toEqual([]);
});

test("saving an earlier Chatbot answer brings back exactly the Widget that answer made", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await openBalanceSheet(newStudent);
  // Save from a reopened conversation after the Student has changed the live Widget.
  await page.getByRole("slider", { name: "Bank loan" }).fill("8000");
  await page.reload();
  const reply = page
    .getByRole("log")
    .getByRole("listitem")
    .filter({ hasText: "Scripted reply 2" });
  await reply.getByRole("button", { name: "Save answer" }).click();
  await expect(
    reply.getByRole("button", { name: "Answer saved" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /Chatbot answer/ }).click();
  const note = page.getByRole("region", { name: "Chatbot answer" });
  await expect(note).toContainText("Scripted reply 2: opening idea 2");
  await expect(note.getByRole("slider", { name: "Bank loan" })).toHaveValue(
    "5000",
  );
});

test("an answer saved before Notes still has its original Widget when the Lesson no longer shows it", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await openBalanceSheet(newStudent);
  const db = sql();
  // An earlier exchange only kept its raw reply. Its live Widget has since gone.
  await db`UPDATE exchanges SET built_widgets = NULL WHERE attempt_id IN
    (SELECT id FROM lesson_attempts WHERE student_id=(SELECT id FROM people WHERE email=${email}))`;
  await db`DELETE FROM widgets WHERE attempt_id IN
    (SELECT id FROM lesson_attempts WHERE student_id=(SELECT id FROM people WHERE email=${email}))`;
  await page.reload();
  await expect(page.getByRole("slider")).toHaveCount(0);
  const answer = page
    .getByRole("listitem")
    .filter({ hasText: "Scripted reply 2" });
  await answer.getByRole("button", { name: "Save answer" }).click();
  await expect(
    answer.getByRole("button", { name: "Answer saved" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /Chatbot answer/ }).click();
  await expect(page.getByRole("slider", { name: "Bank loan" })).toHaveValue(
    "5000",
  );
});

test("a Student's own line stays on their Note and in their Notes list", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.goto(lesson);
  const answer = page.getByRole("button", { name: "Save answer" });
  await answer.click();
  await expect(
    page.getByRole("button", { name: "Answer saved" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /Chatbot answer/ }).click();
  await page.getByLabel("Your line").fill("Remember who owns the cart.");
  await page.getByRole("button", { name: "Save line" }).click();
  await expect(page.getByRole("status")).toHaveText("Line saved");
  await expect(page.getByLabel("Your line")).toHaveValue(
    "Remember who owns the cart.",
  );
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /Remember who owns the cart/ }).click();
  await expect(page.getByLabel("Your line")).toHaveValue(
    "Remember who owns the cart.",
  );
});

test("Notes and their sources belong to one approved Student; a whole Topic and an unfinished summary cannot be saved", async ({
  newStudent,
  anotherStudent,
  newPerson,
  ownerPage,
}) => {
  const { page, email } = newStudent;
  await page.goto("/accounting-101");
  await expect(page.getByRole("button", { name: /save/i })).toHaveCount(0);
  await page.goto(lesson);
  const saved = page.waitForResponse(
    (reply) =>
      reply.url().endsWith("/api/notes") && reply.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save answer" }).click();
  const receipt = await saved;
  expect(receipt.status()).toBe(201);
  const request = receipt.request().postDataJSON();
  const { id } = await receipt.json();
  const noteAddress = `/notes/${id}`;
  await page.goto(noteAddress);
  await expect(
    page.getByRole("region", { name: "Chatbot answer" }),
  ).toContainText("Scripted reply 1");
  await expect(page.getByRole("slider")).toHaveCount(0);

  const { page: other } = anotherStudent;
  await other.goto("/notes");
  await expect(other.getByRole("link", { name: /Chatbot answer/ })).toHaveCount(
    0,
  );
  expect((await other.goto(noteAddress))?.status()).toBe(404);
  expect(
    (await other.request.post("/api/notes", { data: request })).status(),
  ).toBe(404);
  for (const [kind, status] of [
    ["Topic", 400],
    ["What to keep", 404],
  ] as const) {
    expect(
      (
        await page.request.post("/api/notes", {
          data: { ...request, source: { kind } },
        })
      ).status(),
    ).toBe(status);
  }

  const waiting = newPerson.page;
  await waiting.goto(noteAddress);
  await expect(waiting).toHaveURL("/waiting");
  await waiting.goto("/notes");
  await expect(waiting).toHaveURL("/waiting");

  // Removal takes effect on the next save in the already-open Note.
  await ownerPage.goto("/admin");
  await rowOf(ownerPage, email).getByRole("button", { name: "Remove" }).click();
  await expect(rowOf(ownerPage, email)).toContainText("Removed");
  await page.getByLabel("Your line").fill("A new line");
  await page.getByRole("button", { name: "Save line" }).click();
  await expect(page).toHaveURL("/waiting");
  await page.goto(noteAddress);
  await expect(page).toHaveURL("/waiting");
});
