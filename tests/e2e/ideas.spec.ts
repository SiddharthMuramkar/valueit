import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { publishPlans } from "../../src/lesson-plans/publish-plans";
import { publishPlan } from "../../src/lesson-plans/published-plans";
import {
  putMadeUpMaterialInPlace,
  removeMadeUpTopic,
} from "../made-up-material";
import { startOnPlan } from "./made-up-lesson";
import { test } from "./made-up-people";

test.skip(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
  "needs the test copy",
);

const lessonOne = "/accounting-101/1";
const turnAddress = `${lessonOne}/turn`;
const goOnAddress = `${lessonOne}/go-on`;

const sql = () => neon(process.env.DATABASE_URL ?? "");

/**
 * The made-up Lesson: three ideas, the first with no Test intuition, then one
 * after each of the other two, on Widget briefs the stand-in can build.
 */
const madeUpLesson = readFileSync(
  "tests/fixtures/lesson-plans/made-up-lesson.md",
  "utf8",
);

/** Test intuition 1 as the made-up Lesson words it, after idea 2. */
const first = {
  question:
    "The company is sold for 3,000, and it owes the bank 5,000. What does Maya get?",
  answers: [
    "3,000. The company is hers.",
    "Nothing, and she must pay the bank the 2,000 still owed.",
    "Nothing. The bank takes the 3,000, and Maya loses her 6,000 but no more.",
    "Half of it, 1,500, shared with the bank.",
  ],
};
const [firstA, firstB, firstRight, firstD] = first.answers;

/** Test intuition 2, after idea 3, the last. */
const second = {
  question:
    "Maya's company borrows 5,000 from the bank and buys a coffee machine with it. What happens to what's left for Maya?",
  answers: [
    "It goes up by 5,000. The company has a new machine.",
    "It goes down by 5,000. The company owes the bank.",
    "It stays the same. The company owns 5,000 more and owes 5,000 more.",
    "It depends on how good the machine is.",
  ],
};
const secondRight = second.answers[2];

const whatToKeep = [
  "A company gets its money from owners and lenders. Lenders are paid first; owners get whatever is left.",
  "What is left for the owners is what the company owns less what it owes.",
];

/** Marks a score, a grade or a count of picks would leave on the page. */
const marking =
  /score|grade|points|tries|attempts|mistakes|\d+\s*(wrong|right|correct)|(wrong|right|correct)\s*\d+|\d+\s*(of|out of|\/)\s*\d+\s*(right|correct)/i;

const conversationOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" });

/** Everything said on this page, oldest first. */
const saidOn = (page: Page) => conversationOn(page).getByRole("listitem");

const widgetPaneOn = (page: Page) =>
  page.getByRole("region", { name: "Widget" });

const testIntuitionOn = (page: Page) =>
  widgetPaneOn(page).getByRole("region", { name: "Test intuition" });

const answerOn = (page: Page, text: string) =>
  testIntuitionOn(page).getByRole("button", { name: text });

const goOnOn = (page: Page) =>
  page.getByRole("button", { name: "Go on", exact: true });

const stuckOn = (page: Page) =>
  page.getByRole("button", { name: "I’m stuck", exact: true });

/** Where the test copy says the Student is in their attempt. */
async function positionOf(email: string) {
  const [attempt] = await sql()`
    SELECT attempt.current_idea, attempt.finished_at IS NOT NULL AS finished
    FROM lesson_attempts AS attempt
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
  `;
  return attempt;
}

/** The picks the test copy holds for the Student, oldest first. */
async function picksOf(email: string) {
  const picks = await sql()`
    SELECT exchange.idea, exchange.did
    FROM exchanges AS exchange
    JOIN lesson_attempts AS attempt ON attempt.id = exchange.attempt_id
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email} AND exchange.did->>'kind' = 'picked'
    ORDER BY exchange.place
  `;
  return picks.map(({ idea, did }) => ({ idea, ...did }));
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

/** Opens the made-up Lesson and waits for the Chatbot to open idea 1. */
async function openTheMadeUpLesson({
  email,
  page,
}: {
  email: string;
  page: Page;
}) {
  await startOnPlan(email, madeUpLesson);
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
}

/** Presses Go on and waits for the Chatbot to open the next idea. */
async function goOnTo(page: Page, idea: number) {
  const said = await saidOn(page).count();
  await goOnOn(page).click();
  await expect(page.getByText(`Idea ${idea} of 3`)).toBeVisible();
  await expect(saidOn(page)).toHaveCount(said + 1);
}

/** Picks an answer and waits for the Chatbot's explanation. */
async function pick(page: Page, answer: string) {
  const said = await saidOn(page).count();
  await answerOn(page, answer).click();
  await expect(saidOn(page)).toHaveCount(said + 2);
}

test("Go on is absent until the Chatbot has opened an idea with no Test intuition; pressing it starts the next idea, which the Chatbot opens", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await startOnPlan(email, madeUpLesson);
  const release = await holdTurns(page);

  await page.goto(lessonOne);
  await expect(page.getByText("Idea 1 of 3")).toBeVisible();
  await expect(page.getByText("The Chatbot is thinking…")).toBeVisible();
  await expect(goOnOn(page)).toHaveCount(0);

  release();
  await expect(saidOn(page)).toHaveText([
    "Chatbot: Scripted reply 1: opening idea 1, “Who paid for the cart”.",
  ]);
  await expect(goOnOn(page)).toBeVisible();
  await expect(testIntuitionOn(page)).toHaveCount(0);

  await goOnOn(page).click();

  await expect(page.getByText("Idea 2 of 3")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Who is paid first" }),
  ).toBeVisible();
  await expect(saidOn(page)).toHaveText([
    "Chatbot: Scripted reply 1: opening idea 1, “Who paid for the cart”.",
    "Chatbot: Scripted reply 2: opening idea 2, “Who is paid first”.",
  ]);
  expect(await positionOf(email)).toEqual({ current_idea: 2, finished: false });
});

test("the Test intuition appears inside the Widget pane with the Plan's own question and four answers, word for word, and Go on stays away until it is right", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await openTheMadeUpLesson(newStudent);
  await goOnTo(page, 2);

  const asked = testIntuitionOn(page);
  await expect(asked.getByText(first.question, { exact: true })).toBeVisible();
  await expect(asked.getByRole("button")).toHaveCount(4);
  for (const answer of first.answers) {
    await expect(asked.getByText(answer, { exact: true })).toBeVisible();
  }
  await expect(goOnOn(page)).toHaveCount(0);
});

test("the server refuses a direct request to go on, or to finish, before the Test intuition is right", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await openTheMadeUpLesson(newStudent);
  await goOnTo(page, 2);

  // Going on from idea 2, before its Test intuition is right.
  expect((await page.request.post(goOnAddress)).status()).toBe(409);
  await pick(page, firstA);
  expect((await page.request.post(goOnAddress)).status()).toBe(409);
  expect(await positionOf(email)).toEqual({ current_idea: 2, finished: false });

  await pick(page, firstRight);
  await goOnTo(page, 3);

  // Finishing from idea 3, the last, before its Test intuition is right.
  expect((await page.request.post(goOnAddress)).status()).toBe(409);
  await pick(page, second.answers[3]);
  expect((await page.request.post(goOnAddress)).status()).toBe(409);
  expect(await positionOf(email)).toEqual({ current_idea: 3, finished: false });
  await page.reload();
  await expect(page.getByText("Idea 3 of 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to keep" })).toHaveCount(
    0,
  );
});

test("a wrong pick is recorded, marked with a cross and a word, and explained on the Widget the Plan names for that answer; the Lesson is not finished and the Student picks again", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await openTheMadeUpLesson(newStudent);
  await goOnTo(page, 2);
  // W1 is on screen until the explanation builds W2.
  await expect(
    widgetPaneOn(page).getByRole("heading", {
      name: "Who paid for the cart",
    }),
  ).toBeVisible();

  await answerOn(page, firstB).click();

  await expect(answerOn(page, firstB)).toContainText("Wrong");
  await expect(saidOn(page)).toHaveText([
    "Chatbot: Scripted reply 1: opening idea 1, “Who paid for the cart”.",
    "Chatbot: Scripted reply 2: opening idea 2, “Who is paid first”.",
    `You: I pick b: ${firstB}`,
    `Chatbot: Scripted reply 3: you picked b, “${firstB}”, which is wrong. The Plan shows why with W2: what the company owes is the company's own debt, set against what the company owns.`,
  ]);
  // The answer's "What shows why" names W2, and the explanation builds it.
  await expect(
    widgetPaneOn(page).getByRole("heading", {
      name: "The cart's balance sheet",
    }),
  ).toBeVisible();
  // The question stays, beneath the Widget that explains the pick.
  await expect(testIntuitionOn(page)).toContainText(first.question);
  expect(await picksOf(email)).toEqual([
    {
      idea: 2,
      kind: "picked",
      testIntuition: 1,
      answer: "b",
      text: firstB,
      right: false,
    },
  ]);
  expect(await positionOf(email)).toEqual({ current_idea: 2, finished: false });
  await expect(goOnOn(page)).toHaveCount(0);

  // As many tries as it takes: each wrong pick is recorded and marked.
  await expect(answerOn(page, firstB)).toBeDisabled();
  await expect(answerOn(page, firstD)).toBeEnabled();
  await answerOn(page, firstD).click();
  await expect(answerOn(page, firstD)).toContainText("Wrong");
  await expect(answerOn(page, firstB)).toContainText("Wrong");
  expect((await picksOf(email)).map(({ answer }) => answer)).toEqual([
    "b",
    "d",
  ]);
  await expect(goOnOn(page)).toHaveCount(0);
});

test("a right pick is recorded, marked with a tick and a word, and the Chatbot says why it is right; Go on follows", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await openTheMadeUpLesson(newStudent);
  await goOnTo(page, 2);

  await answerOn(page, firstRight).click();

  await expect(answerOn(page, firstRight)).toContainText("Right");
  await expect(saidOn(page).last()).toHaveText(
    `Chatbot: Scripted reply 3: you picked c, “${firstRight}”, which is right. The Plan shows why with W1 with the price at 3,000.`,
  );
  expect(await picksOf(email)).toEqual([
    {
      idea: 2,
      kind: "picked",
      testIntuition: 1,
      answer: "c",
      text: firstRight,
      right: true,
    },
  ]);
  // Got right, the question takes no more picks.
  for (const answer of first.answers) {
    await expect(answerOn(page, answer)).toBeDisabled();
  }
  await expect(goOnOn(page)).toBeVisible();
  // Asking the server outright for another pick gets none.
  const again = await page.request.post(turnAddress, {
    data: { did: { kind: "picked", answer: "a" } },
  });
  expect(again.status()).toBe(409);
  expect(await picksOf(email)).toHaveLength(1);
});

test("I'm stuck starts a turn, and nothing on screen gives the answer away before a pick", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await openTheMadeUpLesson(newStudent);

  // On an idea with no Test intuition, I'm stuck gets help with the idea.
  await stuckOn(page).click();
  await expect(saidOn(page)).toHaveText([
    "Chatbot: Scripted reply 1: opening idea 1, “Who paid for the cart”.",
    "You: I’m stuck.",
    "Chatbot: Scripted reply 2: help with idea 1, “Who paid for the cart”, for a Student who is stuck.",
  ]);

  await goOnTo(page, 2);
  await stuckOn(page).click();

  await expect(saidOn(page).last()).toHaveText(
    "Chatbot: Scripted reply 4: a hint for Test intuition 1, which never gives its answer.",
  );
  const [, stuck, , hinted] = await sql()`
    SELECT exchange.idea, exchange.did
    FROM exchanges AS exchange
    JOIN lesson_attempts AS attempt ON attempt.id = exchange.attempt_id
    JOIN people ON people.id = attempt.student_id
    WHERE people.email = ${email}
    ORDER BY exchange.place
  `;
  expect(stuck).toEqual({ idea: 1, did: { kind: "stuck" } });
  expect(hinted).toEqual({ idea: 2, did: { kind: "stuck" } });

  // No answer is marked, and every one can be picked alike.
  for (const answer of first.answers) {
    await expect(answerOn(page, answer)).toBeEnabled();
    await expect(answerOn(page, answer)).not.toContainText(/Right|Wrong/);
  }
  // A pick draws its tick or cross where the answer's letter was.
  await expect(testIntuitionOn(page).locator("svg")).toHaveCount(0);
  await expect(conversationOn(page)).not.toContainText(firstRight);
  // Nor does the page carry which answer is right, out of sight.
  const served = await page.content();
  expect(served).not.toContain("c ✓");
  expect(served).not.toMatch(/right\\*":\s*true/);
});

test("with every Test intuition right, the Student reaches What to keep, sees the Plan's summary, and the attempt is finished", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await openTheMadeUpLesson(newStudent);
  await goOnTo(page, 2);
  await pick(page, firstRight);
  await goOnTo(page, 3);
  await expect(
    widgetPaneOn(page).getByRole("heading", {
      name: "The cart's balance sheet",
    }),
  ).toBeVisible();
  await expect(testIntuitionOn(page)).toContainText(second.question);
  await pick(page, secondRight);
  await expect(answerOn(page, secondRight)).toContainText("Right");

  await goOnOn(page).click();

  await expect(page.getByText("Lesson finished")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "What to keep" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "What to keep" }).getByRole("listitem"),
  ).toHaveText(whatToKeep);
  await expect(goOnOn(page)).toHaveCount(0);
  expect(await positionOf(email)).toEqual({ current_idea: 3, finished: true });

  // Finished stays finished, and going on again changes nothing.
  expect((await page.request.post(goOnAddress)).status()).toBe(409);
  await page.reload();
  await expect(
    page.getByRole("region", { name: "What to keep" }).getByRole("listitem"),
  ).toHaveText(whatToKeep);

  await page.getByRole("button", { name: "Save What to keep" }).click();
  await expect(page.getByText("Summary saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /What to keep/ }).click();
  await expect(
    page.getByRole("region", { name: "What to keep" }).getByRole("listitem"),
  ).toHaveText(whatToKeep);
  const source = page.getByRole("link", { name: /Lesson 1/ });
  await expect(source).toHaveAttribute("href", `${lessonOne}?attempt=1`);
  await source.click();
  await expect(page.getByText("Lesson finished")).toBeVisible();
});

test("no score, grade or count of wrong picks is shown anywhere", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await openTheMadeUpLesson(newStudent);
  await goOnTo(page, 2);
  await pick(page, firstA);
  await pick(page, firstB);
  await pick(page, firstD);
  await expect(page.locator("body")).not.toContainText(marking);
  await pick(page, firstRight);
  await expect(page.locator("body")).not.toContainText(marking);
  await goOnTo(page, 3);
  await pick(page, second.answers[0]);
  await pick(page, secondRight);
  await expect(page.locator("body")).not.toContainText(marking);
  await goOnOn(page).click();
  await expect(page.getByText("Lesson finished")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(marking);

  await page.goto("/accounting-101");
  await expect(page.getByRole("list", { name: "Lessons" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(marking);
});

test("the position and the picks survive a closed tab", async ({
  enterAsSomeoneNew,
  newStudent,
}) => {
  await openTheMadeUpLesson(newStudent);
  await goOnTo(newStudent.page, 2);
  await pick(newStudent.page, firstB);
  await newStudent.page.close();

  // The same Student, in a browser of their own.
  const { page } = await enterAsSomeoneNew({ email: newStudent.email });
  await page.goto(lessonOne);

  await expect(page.getByText("Idea 2 of 3")).toBeVisible();
  await expect(answerOn(page, firstB)).toContainText("Wrong");
  await expect(answerOn(page, firstB)).toBeDisabled();
  await expect(goOnOn(page)).toHaveCount(0);
  await pick(page, firstRight);
  await page.close();

  const again = await enterAsSomeoneNew({ email: newStudent.email });
  await again.page.goto(lessonOne);

  await expect(again.page.getByText("Idea 2 of 3")).toBeVisible();
  await expect(answerOn(again.page, firstB)).toContainText("Wrong");
  await expect(answerOn(again.page, firstRight)).toContainText("Right");
  await expect(goOnOn(again.page)).toBeVisible();
  // No second opening: the conversation is as it was left.
  await expect(saidOn(again.page)).toHaveCount(6);
  await goOnTo(again.page, 3);
  await again.page.reload();
  await expect(again.page.getByText("Idea 3 of 3")).toBeVisible();
  await expect(saidOn(again.page)).toHaveCount(7);
});

test("finishing opens the next published Lesson, and taking it again preserves the earlier Lesson attempt", async ({
  newStudent,
  anotherStudent,
}) => {
  test.setTimeout(90_000);
  const { page, email } = newStudent;
  // Publish a made-up second Lesson in the test copy for this walk.
  const secondPlan = `${madeUpLesson.replace(
    "Made-up Topic, Lesson 1",
    "Accounting 101, Lesson 2",
  )}\n<!-- ${randomUUID()} -->\n`;
  const version = await publishPlan("accounting-101", 2, secondPlan);
  const topic = "/accounting-101";
  const lessonTwo = `${topic}/2`;
  try {
    await openTheMadeUpLesson(newStudent);
    await goOnTo(page, 2);
    await pick(page, firstB);
    await page.goto(lessonTwo);
    await expect(page).toHaveURL(topic);
    await expect(
      page.getByRole("list", { name: "Lessons" }).getByRole("listitem").nth(1),
    ).toContainText("Closed");
    await page.goto(lessonOne);
    await pick(page, firstRight);
    await goOnTo(page, 3);
    await pick(page, secondRight);
    await goOnOn(page).click();
    await expect(page.getByText("Lesson finished")).toBeVisible();

    const loan = widgetPaneOn(page).getByRole("slider", {
      name: "Bank loan",
      exact: true,
    });
    const amountsSaved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/amounts") && response.status() === 204,
    );
    await loan.fill("8000");
    const oldAttemptNumber = (await amountsSaved).request().headers()[
      "x-lesson-attempt"
    ];
    const conversation = await saidOn(page).allTextContents();
    await page.goto(topic);
    const lessons = page
      .getByRole("list", { name: "Lessons" })
      .getByRole("listitem");
    await expect(lessons.first()).toContainText("Finished");
    await expect(lessons.nth(1)).toContainText("Next");
    await lessons.nth(1).getByRole("link").click();
    await expect(page).toHaveURL(lessonTwo);
    await expect(saidOn(page)).toHaveCount(1);
    await expect(saidOn(page)).toContainText(
      "Let's work through another example.",
    );
    await page.getByRole("link", { name: "Notes", exact: true }).click();
    await expect(page).toHaveURL("/notes");

    await anotherStudent.page.goto(lessonTwo);
    await expect(anotherStudent.page).toHaveURL(topic);
    const turns: string[] = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.endsWith("/turn")) turns.push(req.url());
    });
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveText(conversation);
    await expect(
      widgetPaneOn(page).getByRole("heading", {
        name: "The cart's balance sheet",
      }),
    ).toBeVisible();
    await expect(answerOn(page, secondRight)).toContainText("Right");
    expect(turns).toEqual([]);

    // Delay the final saved amount until the retake has opened in the same tab.
    let release = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**${lessonOne}/amounts`, async (route) => {
      await released;
      await route.continue();
    });
    const finalSave = page.waitForResponse((response) =>
      response.url().endsWith("/amounts"),
    );
    await loan.fill("7000");
    try {
      await page.getByRole("button", { name: "Take again" }).click();
      await expect(page.getByText("Idea 1 of 5")).toBeVisible();
    } finally {
      release();
    }
    expect((await finalSave).status()).toBe(204);
    await expect(saidOn(page)).toHaveCount(1);
    // A message from the still-open earlier tab cannot enter the new conversation.
    const stale = await page.request.post(turnAddress, {
      headers: { "X-Lesson-Attempt": oldAttemptNumber },
      data: {
        did: { kind: "said", words: "A question from my earlier attempt" },
      },
    });
    expect(stale.status()).toBe(409);
    const beforeArchive = turns.length;
    await page.getByText("Earlier attempts", { exact: true }).click();
    await page.getByRole("link", { name: "Attempt 1", exact: true }).click();
    await expect(saidOn(page)).toHaveText(conversation);
    await expect(
      page.getByRole("heading", { name: "What to keep" }),
    ).toBeVisible();
    await expect(
      widgetPaneOn(page).getByRole("heading", {
        name: "The cart's balance sheet",
      }),
    ).toBeVisible();
    await expect(loan).toHaveValue("7000");
    expect(turns.length).toBe(beforeArchive);
    const archivedURL = page.url();
    await page.getByRole("button", { name: "Save What to keep" }).click();
    await expect(
      page.getByText("Summary saved", { exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Notes", exact: true }).click();
    await page.getByRole("link", { name: /What to keep/ }).click();
    await page.getByRole("link", { name: /Lesson 1/ }).click();
    await expect(page).toHaveURL(archivedURL);
    await expect(loan).toHaveValue("7000");
    expect(turns.length).toBe(beforeArchive);

    await anotherStudent.page.goto(archivedURL);
    await expect(saidOn(anotherStudent.page)).toHaveCount(0);
    await page.goto(lessonTwo);
    await expect(page).toHaveURL(lessonTwo);
  } finally {
    await sql()`DELETE FROM lesson_attempts WHERE lesson = 2 AND student_id IN (SELECT id FROM people WHERE email = ${email})`;
    await sql()`DELETE FROM lesson_plan_versions WHERE id = ${version.id} AND NOT EXISTS (SELECT 1 FROM lesson_attempts WHERE plan_version_id = ${version.id})`;
  }
});

const correction =
  "We said the owner was paid first, but the bank is paid first.";
const correctedLesson =
  madeUpLesson.replace("Maya's cart, idea by idea", "The corrected cart") +
  `\n## Correction\n\n${correction}\n`;

// Give this attempt its own publication history so other Students in this run
// can keep taking the real Lesson. A null cursor exercises pre-deployment attempts.
async function onEarlierPlan(
  email: string,
  run: (publish: (markdown: string) => Promise<void>) => Promise<void>,
) {
  const folder = mkdtempSync(path.join(tmpdir(), "valueit-cart-"));
  const topic = `made-up-${randomUUID()}`;
  mkdirSync(path.join(folder, topic));
  async function publish(markdown: string) {
    writeFileSync(path.join(folder, topic, "01-cart.md"), markdown);
    await publishPlans(folder);
  }
  try {
    await putMadeUpMaterialInPlace(process.env.DATABASE_URL ?? "", topic);
    await publish(madeUpLesson);
    await sql()`
      insert into lesson_attempts (student_id, topic, lesson, plan_version_id)
      select people.id, 'accounting-101', 1, v.id from people, lesson_plan_versions v
      where people.email = ${email} and v.topic = ${topic}
    `;
    await run(publish);
  } finally {
    await sql()`delete from lesson_attempts where plan_version_id in (select id from lesson_plan_versions where topic = ${topic})`;
    await sql()`delete from lesson_plan_versions where topic = ${topic}`;
    await removeMadeUpTopic(process.env.DATABASE_URL ?? "", topic);
    rmSync(folder, { recursive: true, force: true });
  }
}

test("an ordinary deployment leaves an attempt pinned; the next turn adopts a correction, keeping the saved Widget and pick", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await onEarlierPlan(email, async (publish) => {
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveCount(1);
    await goOnTo(page, 2);
    await pick(page, firstB);
    const answer = saidOn(page).last();
    await answer.getByRole("button", { name: "Save answer" }).click();
    await expect(
      answer.getByRole("button", { name: "Answer saved" }),
    ).toBeVisible();
    // Notes saved before deployment-time publication have no version column yet.
    await sql()`UPDATE notes SET plan_version_id = NULL WHERE attempt_id IN
      (SELECT id FROM lesson_attempts WHERE student_id=(SELECT id FROM people WHERE email=${email}))`;
    await publish(
      madeUpLesson.replace("Maya's cart, idea by idea", "A revised cart"),
    );
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Maya's cart, idea by idea/ }),
    ).toBeVisible();
    await stuckOn(page).click();
    await expect(saidOn(page).last()).toContainText("a hint");
    await publish(correctedLesson);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Maya's cart, idea by idea/ }),
    ).toBeVisible();
    await stuckOn(page).click();
    await expect(saidOn(page).last()).toContainText(correction);
    await expect(
      page.getByRole("heading", { name: /The corrected cart/ }),
    ).toBeVisible();
    await page.reload();
    await expect(
      widgetPaneOn(page).getByRole("heading", {
        name: "The cart's balance sheet",
      }),
    ).toBeVisible();
    await expect(answerOn(page, firstB)).toContainText("Wrong");
    await stuckOn(page).click();
    await expect(saidOn(page)).toHaveCount(10);
    await expect(saidOn(page).filter({ hasText: correction })).toHaveCount(1);
    await page.getByRole("link", { name: "Notes", exact: true }).click();
    await page.getByRole("link", { name: /Chatbot answer/ }).click();
    await expect(
      page.getByRole("link", { name: /Lesson 1: Maya's cart, idea by idea/ }),
    ).toBeVisible();
  });
});

test("a finished attempt reopens with the correction beside its original summary and saved work", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await onEarlierPlan(email, async (publish) => {
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveCount(1);
    await goOnTo(page, 2);
    await pick(page, firstRight);
    await goOnTo(page, 3);
    await pick(page, secondRight);
    await goOnOn(page).click();
    await expect(page.getByText("Lesson finished")).toBeVisible();
    const exchanges = await saidOn(page).allTextContents();
    await publish(
      correctedLesson.replace(
        "### 3. What the cart owns and owes",
        "### 3. The corrected balance sheet",
      ),
    );
    await page.reload();
    await expect(page.getByText(correction, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Maya's cart, idea by idea/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "What to keep" }).getByRole("listitem"),
    ).toHaveText(whatToKeep);
    await expect(saidOn(page)).toHaveText(exchanges);
    await expect(answerOn(page, secondRight)).toContainText("Right");
    await expect(
      widgetPaneOn(page).getByRole("heading", {
        name: "The cart's balance sheet",
      }),
    ).toBeVisible();
    await stuckOn(page).click();
    await expect(
      saidOn(page).filter({ hasText: "Scripted reply" }).last(),
    ).toContainText("The corrected balance sheet");
  });
});

test("a correction changing a Test intuition keeps the old pick in the conversation and lets the Student answer the corrected question", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await onEarlierPlan(email, async (publish) => {
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveCount(1);
    await goOnTo(page, 2);
    const newQuestion =
      "After the lender has been paid, what can Maya receive?";
    const stale = await page.context().newPage();
    await stale.goto(lessonOne);
    await expect(answerOn(stale, firstRight)).toBeEnabled();
    await publish(correctedLesson.replace(first.question, newQuestion));
    await answerOn(page, firstRight).click();
    await expect(testIntuitionOn(page)).toContainText(newQuestion);
    await expect(saidOn(page)).toContainText([
      `I pick c: ${firstRight}`,
      correction,
    ]);
    await expect(answerOn(page, firstRight)).toBeEnabled();
    const staleResponse = stale.waitForResponse((response) =>
      response.url().endsWith(turnAddress),
    );
    await answerOn(stale, firstRight).click();
    expect((await staleResponse).status()).toBe(409);
    await expect(testIntuitionOn(stale)).toContainText(newQuestion);
    await expect(answerOn(stale, firstRight)).toBeEnabled();
    await stale.close();
    await expect(goOnOn(page)).toHaveCount(0);
    await pick(page, firstRight);
    await expect(goOnOn(page)).toBeVisible();
  });
});

test("an earlier Test intuition changed by a correction must be answered before finishing", async ({
  newStudent,
}) => {
  const { page, email } = newStudent;
  await onEarlierPlan(email, async (publish) => {
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveCount(1);
    await goOnTo(page, 2);
    await pick(page, firstRight);
    await goOnTo(page, 3);
    await publish(
      correctedLesson.replace(
        first.question,
        "After the bank is paid, what can Maya receive?",
      ),
    );
    await stuckOn(page).click();
    await expect(saidOn(page).last()).toContainText(correction);
    await expect(page.getByText("Idea 2 of 3")).toBeVisible();
    expect((await page.request.post(goOnAddress)).status()).toBe(409);
    await pick(page, firstRight);
    await goOnOn(page).click();
    await expect(page.getByText("Idea 3 of 3")).toBeVisible();
    await pick(page, secondRight);
    await goOnOn(page).click();
    await expect(page.getByText("Lesson finished")).toBeVisible();
  });
});
