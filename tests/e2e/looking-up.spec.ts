// The Chatbot searching the course material, through the Lesson screen. The
// scripted stand-in asks for the searches a message names (see
// `src/ai-services/stand-in.ts`), and says how they came back.

import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { madeUpMaterial } from "../made-up-material";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lessonOne = "/accounting-101/1";

/** Everything said on this page, oldest first. */
const saidOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" }).getByRole("listitem");

async function ask(page: Page, words: string) {
  await page.getByLabel("Ask the Chatbot").fill(words);
  await page.getByRole("button", { name: "Send" }).click();
}

/** Asks, and waits for the Chatbot's answer. */
async function askAndWait(page: Page, words: string) {
  const before = await saidOn(page).count();
  await ask(page, words);
  await expect(saidOn(page)).toHaveCount(before + 2);
  return saidOn(page).last();
}

/** The Lesson turn's own record of the searches in one person's attempts. */
async function searchesRecordedFor(email: string) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  return sql`
    SELECT search.place, search.number, search.outcome, search.reach,
           search.topic, search.lesson, search.found
    FROM material_searches AS search
    JOIN lesson_attempts AS attempt ON attempt.id = search.attempt_id
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
    ORDER BY search.place, search.number
  `;
}

/** Every passage the test copy's material holds for Accounting 101, Lesson 1. */
const inLessonOne = new Set(
  madeUpMaterial()
    .passages.filter(({ lessons }) => lessons.includes(1))
    .map(({ reference }) => reference),
);

test("a search the Chatbot asks for runs on the attempt's own Lesson or Topic, and is written to the route's own record", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  await expect(
    await askAndWait(page, "Search this Lesson for what a shop owes"),
  ).toHaveText(
    "Chatbot: Scripted reply 2: the search of this Lesson for “what a shop owes” found 6 passages to teach from.",
  );
  await expect(await askAndWait(page, "Search this Topic for cash")).toHaveText(
    "Chatbot: Scripted reply 3: the search of this Topic for “cash” found 6 passages to teach from.",
  );

  const recorded = await searchesRecordedFor(email);
  expect(recorded).toMatchObject([
    {
      place: 2,
      number: 1,
      outcome: "found",
      reach: "this Lesson",
      topic: "accounting-101",
      lesson: 1,
    },
    {
      place: 3,
      number: 1,
      outcome: "found",
      reach: "this Topic",
      topic: "accounting-101",
      lesson: null,
    },
  ]);
  for (const { found } of recorded) {
    expect(found).toHaveLength(6);
    expect(found.filter((each: string) => !inLessonOne.has(each))).toEqual([]);
  }
  // What was found is for the Chatbot to teach from: none of it reaches the screen.
  const shown = (await page.locator("html").textContent()) ?? "";
  for (const { reference, text } of madeUpMaterial().passages) {
    expect(shown).not.toContain(reference);
    expect(shown).not.toContain(text);
  }
});

test("a search that is unavailable, badly asked or over the limit still ends in an answer, which claims no match", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  // Voyage is down.
  await expect(
    await askAndWait(page, "Search this Lesson for an outage at Voyage"),
  ).toHaveText(
    "Chatbot: Scripted reply 2: the search of this Lesson for “an outage at Voyage” came back unavailable, so this answer keeps to the Lesson Plan.",
  );
  // The Chatbot reaches for another Lesson, which it cannot choose.
  await expect(await askAndWait(page, "Search Lesson 2 for debt")).toHaveText(
    "Chatbot: Scripted reply 3: the search of Lesson 2 for “debt” came back badly asked, so this answer keeps to the Lesson Plan.",
  );
  // A fourth search in one turn.
  await expect(await askAndWait(page, "Search four times for cash")).toHaveText(
    "Chatbot: Scripted reply 4: four searches for “cash” came back found, found, found, over the limit.",
  );

  // No turn failed.
  await expect(
    page.getByRole("region", { name: "Chatbot" }).getByRole("alert"),
  ).toHaveCount(0);
  expect(
    (await searchesRecordedFor(email)).map(({ place, number, outcome }) => [
      place,
      number,
      outcome,
    ]),
  ).toEqual([
    [2, 1, "unavailable"],
    [3, 1, "badly asked"],
    [4, 1, "found"],
    [4, 2, "found"],
    [4, 3, "found"],
    [4, 4, "over the limit"],
  ]);
});

test("an ordinary question makes no search, counted from the route's own record", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  await expect(await askAndWait(page, "What is equity?")).toHaveText(
    "Chatbot: Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
  );

  expect(await searchesRecordedFor(email)).toEqual([]);
});
