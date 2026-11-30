import { readFileSync } from "node:fs";
import { Client, neon } from "@neondatabase/serverless";
import { type APIResponse, expect, type Page } from "@playwright/test";
import type { TurnAsked } from "@/lesson-attempts/exchange";
import { startOnPlan } from "./made-up-lesson";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const sql = () => neon(process.env.DATABASE_URL ?? "");
const lesson = "/accounting-101/1";
const firstNote =
  "The Student found the figures hard to connect. Working through the example helped.";

const shortPlan = readFileSync(
  "tests/fixtures/lesson-plans/made-up.md",
  "utf8",
);

async function savedNote(email: string) {
  const [saved] = await sql()`
    SELECT note FROM student_notes JOIN people ON people.id = student_notes.student_id WHERE email = ${email}
  `;
  return saved?.note;
}

async function turn(page: Page, did: TurnAsked) {
  const response = await page.request.post(`${lesson}/turn`, { data: { did } });
  expect(response.ok()).toBe(true);
  return response.text();
}

async function noteCalls(email: string) {
  return sql()`
    SELECT model, input_tokens, output_tokens FROM usage_records
    JOIN people ON people.id = usage_records.student_id
    WHERE email = ${email} AND job = 'writeStudentNote'
  `;
}

test("finishing once, even from two tabs, writes a private note and records one note job", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  const versionId = await startOnPlan(email, shortPlan);
  await turn(page, { kind: "opened" });
  await turn(page, {
    kind: "picked",
    answer: "a",
    shown: { versionId, question: 1 },
  });
  const finish = () => page.request.post(`${lesson}/go-on`);
  const results = await Promise.all([finish(), finish()]);
  expect(results.map((r) => r.status()).sort()).toEqual([204, 409]);
  expect(await noteCalls(email)).toEqual([
    { model: "gpt-6.2-sol", input_tokens: 500, output_tokens: 30 },
  ]);
  expect(await savedNote(email)).toBe(firstNote);
});

const earlierNote = "Learns best by moving one figure at a time.";

async function saveEarlierNote(email: string) {
  await sql()`
    INSERT INTO student_notes (student_id, note, finished_at)
    SELECT id, ${earlierNote}, now() - interval '1 day' FROM people WHERE email = ${email}
  `;
}

test("the next Lesson's first turn uses its Student's earlier note privately and finishing updates it", async ({
  newStudent,
  anotherStudent,
}) => {
  const { email, page } = newStudent;
  await saveEarlierNote(email);
  const versionId = await startOnPlan(email, shortPlan);
  const opening = await turn(page, { kind: "opened" });
  expect(JSON.parse(opening).reply).toContain(
    "Let's work through another example.",
  );
  expect(opening).not.toContain(earlierNote);
  const served = await page.request.get(lesson);
  expect(await served.text()).not.toContain(earlierNote);

  const otherOpening = await turn(anotherStudent.page, { kind: "opened" });
  expect(JSON.parse(otherOpening).reply).not.toContain(
    "Let's work through another example.",
  );
  expect(otherOpening).not.toContain(earlierNote);

  await turn(page, {
    kind: "picked",
    answer: "a",
    shown: { versionId, question: 1 },
  });
  expect((await page.request.post(`${lesson}/go-on`)).status()).toBe(204);
  expect(await savedNote(email)).toBe(
    "The Student now links the earlier explanation to the new worked example.",
  );
});

test("a failed note job leaves the Lesson finished and the earlier note in place without a retry", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await saveEarlierNote(email);
  const versionId = await startOnPlan(email, shortPlan);
  await turn(page, { kind: "opened" });
  await turn(page, { kind: "said", words: "Act out a failed note job" });
  await turn(page, {
    kind: "picked",
    answer: "a",
    shown: { versionId, question: 1 },
  });
  expect((await page.request.post(`${lesson}/go-on`)).status()).toBe(204);
  await page.goto(lesson);
  await expect(page.getByText("Lesson finished")).toBeVisible();
  expect((await page.request.post(`${lesson}/go-on`)).status()).toBe(409);
  expect(await savedNote(email)).toBe(earlierNote);
  expect(await noteCalls(email)).toEqual([
    { model: "gpt-6.2-sol", input_tokens: null, output_tokens: null },
  ]);
});

test("only the owner sees each Student's note and usage grouped by Student, job and model", async ({
  newStudent,
  anotherStudent,
  ownerPage,
}) => {
  const { email, page } = newStudent;
  await saveEarlierNote(email);
  const other = anotherStudent.email;
  await sql()`
    INSERT INTO usage_records (student_id, job, model, input_tokens, output_tokens, web_searches)
    SELECT p.id, u.job, u.model, u.input, u.output, u.searches
    FROM (VALUES
      (${email}, 'teach', 'model A', 123, 45, 2),
      (${email}, 'teach', 'model A', 200, 10, 1),
      (${email}, 'teach', 'model A', null, null, null),
      (${email}, 'writeStudentNote', 'model A', 42, 11, 0),
      (${email}, 'teach', 'model B', 15, 6, 0),
      (${other}, 'teach', 'model A', 5, 1, 0)
    ) AS u(email,job,model,input,output,searches)
    JOIN people p ON p.email = u.email
  `;
  await ownerPage.goto("/admin");
  const person = ownerPage
    .getByRole("row")
    .filter({ has: ownerPage.getByRole("cell", { name: email, exact: true }) });
  await expect(person).toContainText(earlierNote);
  const usage = ownerPage.getByRole("table", { name: "Usage per Student" });
  const rows = usage.getByRole("row").filter({
    has: ownerPage.getByRole("rowheader", { name: email, exact: true }),
  });
  await expect(rows).toHaveCount(3);
  const cells = await Promise.all(
    (await rows.all()).map((row) => row.getByRole("cell").allTextContents()),
  );
  expect(cells).toEqual(
    expect.arrayContaining([
      ["teach", "model A", "3", "323", "55", "3", "1"],
      ["writeStudentNote", "model A", "1", "42", "11", "0", "0"],
      ["teach", "model B", "1", "15", "6", "0", "0"],
    ]),
  );
  const otherRow = usage.getByRole("row").filter({
    has: ownerPage.getByRole("rowheader", { name: other, exact: true }),
  });
  await expect(otherRow.getByRole("cell")).toHaveText([
    "teach",
    "model A",
    "1",
    "5",
    "1",
    "0",
    "0",
  ]);
  for (const student of [page, anotherStudent.page]) {
    const response = await student.request.get("/admin");
    expect(response.status()).toBe(404);
    const body = await response.text();
    expect(body).not.toContain(earlierNote);
    expect(body).not.toContain("Usage per Student");
  }
});

test("the finish that unlocks the next Lesson is visible only once its teaching note is ready", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await saveEarlierNote(email);
  const versionId = await startOnPlan(email, shortPlan);
  await turn(page, { kind: "opened" });
  await turn(page, {
    kind: "picked",
    answer: "a",
    shown: { versionId, question: 1 },
  });

  // Hold the note write in flight while another tab checks whether the next Lesson can open.
  const lock = new Client({ connectionString: process.env.DATABASE_URL });
  await lock.connect();
  let finishing: Promise<APIResponse>;
  let visiblyFinished: boolean;
  try {
    await lock.query("BEGIN");
    await lock.query(
      "SELECT n.note FROM student_notes n JOIN people p ON p.id=n.student_id WHERE p.email=$1 FOR UPDATE OF n",
      [email],
    );
    finishing = page.request.post(`${lesson}/go-on`);
    await expect.poll(async () => (await noteCalls(email)).length).toBe(1);
    const [attempt] = await sql()`
      SELECT finished_at IS NOT NULL AS finished FROM lesson_attempts JOIN people ON people.id=lesson_attempts.student_id WHERE email=${email}
    `;
    visiblyFinished = attempt.finished;
  } finally {
    await lock.end();
  }
  expect((await finishing).status()).toBe(204);
  expect(visiblyFinished).toBe(false);
  await page.goto(lesson);
  await expect(page.getByText("Lesson finished")).toBeVisible();
});
