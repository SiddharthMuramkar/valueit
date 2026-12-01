import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { expect, type Page } from "@playwright/test";
import { topics } from "../../src/course/course";
import {
  lessonsWithPlans,
  publishPlan,
} from "../../src/lesson-plans/published-plans";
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

/**
 * A Topic with no Lesson titles yet, taken from the list: titles arrive one
 * Topic at a time, so no test names the one it expects to be without.
 */
function topicWithNoLessons() {
  const topic = topics.find(({ lessons }) => !lessons.length);
  if (!topic) throw new Error("Every Topic has its Lessons");
  return topic;
}

/** What the scripted stand-in says when it opens Lesson 1. */
const opening =
  "Scripted reply 1: opening idea 1, “A company, and who pays for it”.";

const conversationOn = (page: Page) =>
  page.getByRole("log", { name: "Conversation" });

/** What the Chatbot pane says when a turn comes to nothing. */
const noticeOn = (page: Page) =>
  page.getByRole("region", { name: "Chatbot" }).getByRole("alert");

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
    SELECT exchange.idea, exchange.did, exchange.ended, exchange.reply
    FROM exchanges AS exchange
    WHERE exchange.attempt_id = ANY(${attempts.map(({ id }) => id)}::uuid[])
    ORDER BY exchange.place
  `;
  return { attempts, exchanges };
}

/** The usage records written for one person, oldest first. */
async function usageOf(email: string) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  return sql`
    SELECT usage.job, usage.model, usage.input_tokens, usage.output_tokens,
           usage.web_searches
    FROM usage_records AS usage
    JOIN people ON people.id = usage.student_id
    WHERE people.email = ${email}
    ORDER BY usage.called_at
  `;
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

test("an address that names no Topic, or a Topic with no Lessons yet, leads nowhere", async ({
  page,
}) => {
  const { key } = topicWithNoLessons();
  await enterAs(page, "student@example.test");

  for (const address of [
    "/no-such-topic",
    "/no-such-topic/1",
    `/${key}`,
    `/${key}/1`,
  ]) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(404);
  }
  for (const address of ["/no-such-topic/1/turn", `/${key}/1/turn`]) {
    const turn = await page.request.post(address, {
      data: { did: { kind: "opened" } },
    });
    expect(turn.status(), address).toBe(404);
  }
});

for (const [who, email, sentTo] of [
  ["a signed-out visitor", undefined, "/sign-in"],
  ["a person awaiting approval", "awaiting@example.test", "/waiting"],
] as const) {
  test(`${who} gets the plain 404 for an address that names no Topic, and is turned away from every address of a known Topic`, async ({
    page,
  }) => {
    if (email) await enterAs(page, email);
    const { key } = topicWithNoLessons();

    // An unknown Topic holds nothing private, so a broken link is a 404.
    for (const address of ["/no-such-topic", "/no-such-topic/1"]) {
      const response = await page.goto(address);
      expect(response?.status(), address).toBe(404);
      await expect(page).toHaveURL(address);
    }
    // What a known Topic holds, even that it has no Lessons, is not for them.
    for (const address of [`/${key}`, `/${key}/1`, "/accounting-101/13"]) {
      await page.goto(address);
      await expect(page, address).toHaveURL(sentTo);
    }
    for (const action of ["turn", "go-on", "amounts"]) {
      const unknown = await page.request.post(`/no-such-topic/1/${action}`, {
        data: {},
        maxRedirects: 0,
      });
      expect(unknown.status(), action).toBe(404);
      for (const lesson of [`/${key}/1`, "/accounting-101/13"]) {
        const known = await page.request.post(`${lesson}/${action}`, {
          data: {},
          maxRedirects: 0,
        });
        expect(known.status(), `${lesson}/${action}`).toBe(307);
        expect(known.headers().location).toBe(sentTo);
      }
    }
  });
}

test("the Topic page leads to every Topic that has Lessons, beside the one list of its Lessons", async ({
  page,
}) => {
  await enterAs(page, "student@example.test");

  const named = page.getByRole("navigation", { name: "Topics" });
  await expect(named.getByRole("link")).toHaveText(
    topics.filter(({ lessons }) => lessons.length).map(({ name }) => name),
  );
  await expect(
    named.getByRole("link", { name: "Accounting 101" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("list", { name: "Lessons" })).toHaveCount(1);
});

test("a Student sees every Lesson of the later Topics with titles closed, and not ready until its Plan is published", async ({
  page,
}) => {
  // Lessons open in the Course's order, so none of these opens before the
  // whole of Accounting 101 is finished, whichever of their Plans are
  // published. Which are is read from the test copy, not counted here.
  const later = topics.filter(
    ({ key, lessons }) => key !== "accounting-101" && lessons.length,
  );
  expect(later.map(({ key }) => key)).toEqual(
    expect.arrayContaining([
      "statistics-for-finance",
      "fundamentals-of-finance",
    ]),
  );
  await enterAs(page, "student@example.test");

  for (const topic of later) {
    const published = await lessonsWithPlans(topic.key);
    await page.goto(`/${topic.key}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      topic.name,
    );
    await expect(
      page.getByRole("navigation", { name: "Topics" }).getByRole("link", {
        name: topic.name,
      }),
    ).toHaveAttribute("aria-current", "page");

    const listed = page
      .getByRole("list", { name: "Lessons" })
      .getByRole("listitem");
    await expect(listed).toHaveCount(topic.lessons.length);
    await expect(listed).toContainText([...topic.lessons]);
    for (const [index, row] of (await listed.all()).entries()) {
      const where = `${topic.key}/${index + 1}`;
      await expect(row, where).toContainText("Closed");
      await expect(row.getByRole("link"), where).toHaveCount(0);
      if (published.has(index + 1)) {
        await expect(row, where).not.toContainText(
          "This Lesson is not ready yet.",
        );
      } else {
        await expect(row, where).toContainText("This Lesson is not ready yet.");
      }
    }

    // Nor does its first Lesson open at its own address.
    await page.goto(`/${topic.key}/1`);
    await expect(page).toHaveURL(`/${topic.key}`);
    const turn = await page.request.post(`/${topic.key}/1/turn`, {
      data: { did: { kind: "opened" } },
    });
    expect(turn.status()).toBe(404);
  }
});

test("the owner may open a published Lesson that is closed to Students, and the Topic page says so", async ({
  enterAsSomeoneNew,
  newStudent,
}) => {
  // A published third Lesson, which no Student can reach before the second.
  const plan = `${readFileSync(
    "tests/fixtures/lesson-plans/made-up-lesson.md",
    "utf8",
  ).replace(
    "Made-up Topic, Lesson 1",
    "Accounting 101, Lesson 3",
  )}\n<!-- ${randomUUID()} -->\n`;
  const version = await publishPlan("accounting-101", 3, plan);
  const sql = neon(process.env.DATABASE_URL ?? "");
  try {
    // An owner of this test's own, who has finished nothing.
    const owner = await enterAsSomeoneNew();
    await sql`
      UPDATE people SET access = 'approved', is_owner = true
      WHERE email = ${owner.email} AND id LIKE 'stand-in:%'
    `;
    await owner.page.goto("/admin");
    for (const { name } of topics.filter(({ lessons }) => lessons.length)) {
      await expect(owner.page.getByRole("link", { name })).toBeVisible();
    }
    await owner.page.getByRole("link", { name: "Accounting 101" }).click();
    await expect(owner.page).toHaveURL("/accounting-101");

    const third = owner.page
      .getByRole("list", { name: "Lessons" })
      .getByRole("listitem")
      .nth(2);
    await expect(third).toContainText("Closed");
    await expect(third).toContainText(
      "Closed to Students. You may open it as the owner.",
    );
    await third.getByRole("link", { name: lessons[2] }).click();
    await expect(owner.page).toHaveURL("/accounting-101/3");
    await expect(conversationOn(owner.page)).toContainText("Scripted reply 1");

    // To a Student it stays closed, with no link. Their Topic page opened
    // before the Lesson was published, so it is loaded again.
    const { page } = newStudent;
    await page.goto("/accounting-101");
    const forStudent = page
      .getByRole("list", { name: "Lessons" })
      .getByRole("listitem")
      .nth(2);
    await expect(forStudent).not.toContainText("This Lesson is not ready yet.");
    await expect(forStudent).toContainText("Closed");
    await expect(forStudent.getByRole("link")).toHaveCount(0);
    await expect(forStudent).not.toContainText("Closed to Students");
    await page.goto("/accounting-101/3");
    await expect(page).toHaveURL("/accounting-101");
  } finally {
    await sql`DELETE FROM lesson_attempts WHERE plan_version_id = ${version.id}`;
    await sql`DELETE FROM lesson_plan_versions WHERE id = ${version.id}`;
  }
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
    "Chatbot: Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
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
    "Chatbot: Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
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
    "Chatbot: Scripted reply 3: you said “And debt?”. It was given W1’s amounts: loan 5000, price 11000.",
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
    { idea: 1, did: { kind: "opened" }, ended: "answered", reply: opening },
    {
      idea: 1,
      did: { kind: "said", words: "What is equity?" },
      ended: "answered",
      reply:
        "Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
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
    "Chatbot: Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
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
    "Chatbot: Scripted reply 2: you said “What is debt?”. It was given W1’s amounts: loan 5000, price 11000.",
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

test("a scripted refusal is shown as a refusal and saved as declined", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  await ask(page, "Act out a refusal");

  const refusal =
    "Scripted reply 2: the stand-in declines to answer “Act out a refusal”.";
  await expect(saidOn(page)).toHaveText([
    `Chatbot: ${opening}`,
    "You: Act out a refusal",
    `Chatbot: Declined. ${refusal}`,
  ]);
  expect((await savedFor(email)).exchanges).toEqual([
    { idea: 1, did: { kind: "opened" }, ended: "answered", reply: opening },
    {
      idea: 1,
      did: { kind: "said", words: "Act out a refusal" },
      ended: "declined",
      reply: refusal,
    },
  ]);

  // It is still there when the Lesson is opened again.
  await page.reload();
  await expect(saidOn(page).last()).toHaveText(`Chatbot: Declined. ${refusal}`);
});

for (const failure of [
  "a failed connection",
  "a cut-short reply",
  "an empty reply",
]) {
  test(`${failure} saves nothing and offers Try again, which carries on from the last saved turn`, async ({
    newStudent,
  }) => {
    const { email, page } = newStudent;
    const before = [
      `Chatbot: ${opening}`,
      "You: What is equity?",
      "Chatbot: Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
    ];
    await page.goto(lessonOne);
    await expect(saidOn(page)).toHaveCount(1);
    await ask(page, "What is equity?");
    await expect(saidOn(page)).toHaveText(before);

    // The stand-in acts this out the first time it is asked, as a passing
    // fault would, and answers when asked again.
    const words = `Act out ${failure}`;
    await ask(page, words);

    await expect(noticeOn(page)).toContainText(
      "The Chatbot’s reply did not come through, so nothing was saved.",
    );
    await expect(saidOn(page)).toHaveText([...before, `You: ${words}`]);
    expect((await savedFor(email)).exchanges).toHaveLength(2);

    await page.getByRole("button", { name: "Try again" }).click();

    // A third reply means the stand-in was given the two saved exchanges and
    // nothing of the turn that failed.
    const answer = `Scripted reply 3: you said “${words}”. It was given W1’s amounts: loan 5000, price 11000.`;
    await expect(saidOn(page)).toHaveText([
      ...before,
      `You: ${words}`,
      `Chatbot: ${answer}`,
    ]);
    await expect(noticeOn(page)).toHaveCount(0);
    const { exchanges } = await savedFor(email);
    expect(exchanges).toHaveLength(3);
    expect(exchanges[2]).toEqual({
      idea: 1,
      did: { kind: "said", words },
      ended: "answered",
      reply: answer,
    });
  });
}

test("a scripted stop by OpenAI shows the plain message that the Chatbot cannot answer right now", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  await ask(page, "Act out a stop by OpenAI");

  await expect(noticeOn(page)).toContainText(
    "The Chatbot cannot answer right now. This is not your fault, and your Lesson is saved as you left it. Try again later. If it keeps happening, tell the owner.",
  );
  await expect(
    noticeOn(page).getByRole("button", { name: "Try again" }),
  ).toBeVisible();
  expect((await savedFor(email)).exchanges).toHaveLength(1);
});

test("while a turn runs, the Chatbot shows it is thinking, with the time so far", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  // The next turn takes as long as the test holds it.
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(`**${lessonOne}/turn`, async (route) => {
    await held;
    await route.continue();
  });

  await ask(page, "What is equity?");

  const thinking = page
    .getByRole("region", { name: "Chatbot" })
    .getByText("The Chatbot is thinking");
  await expect(thinking).toHaveText("The Chatbot is thinking… 0:00");
  await expect(thinking).toHaveText("The Chatbot is thinking… 0:02");
  answer();
  await expect(saidOn(page).last()).toHaveText(
    "Chatbot: Scripted reply 2: you said “What is equity?”. It was given W1’s amounts: loan 5000, price 11000.",
  );
  await expect(thinking).toHaveCount(0);
});

test("each Student action makes exactly one teaching call, and a typed message one judging call before it, each with its own usage record of the Student, the job, the model and the amount used", async ({
  anotherStudent,
  newStudent,
}) => {
  const { email, page } = newStudent;
  const teaching = {
    job: "teach",
    model: "gpt-6.2-sol",
    input_tokens: 1200,
    output_tokens: 300,
    web_searches: 0,
  };
  // Whether a typed message asks about today is judged by a job of its own.
  const judging = {
    job: "judge today",
    model: "gpt-6.2-sol",
    input_tokens: 200,
    output_tokens: 20,
    web_searches: 0,
  };
  // An opening is not judged.
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  expect(await usageOf(email)).toEqual([teaching]);

  await ask(page, "What is equity?");
  await expect(saidOn(page)).toHaveCount(3);
  expect(await usageOf(email)).toEqual([teaching, judging, teaching]);

  // A call that comes to nothing is recorded too, with no amount, since no
  // reply came back to say. It is not made again by itself.
  await ask(page, "Act out a failed connection, to count the calls");
  await expect(noticeOn(page)).toBeVisible();
  const nothingCameBack = {
    ...teaching,
    input_tokens: null,
    output_tokens: null,
    web_searches: null,
  };
  expect(await usageOf(email)).toEqual([
    teaching,
    judging,
    teaching,
    judging,
    nothingCameBack,
  ]);

  // Trying again takes the whole turn again, from the judging call.
  await noticeOn(page).getByRole("button", { name: "Try again" }).click();
  await expect(saidOn(page)).toHaveCount(5);
  expect(await usageOf(email)).toEqual([
    teaching,
    judging,
    teaching,
    judging,
    nothingCameBack,
    judging,
    teaching,
  ]);

  // Each record is against the Student whose action made the call.
  await anotherStudent.page.goto(lessonOne);
  await expect(saidOn(anotherStudent.page)).toHaveCount(1);
  expect(await usageOf(anotherStudent.email)).toEqual([teaching]);
  expect(await usageOf(email)).toHaveLength(7);
});

/**
 * The made-up web sources the stand-in cites when it is offered the web, each
 * with the claim it supports.
 */
const webSources = [
  {
    claim: "Lemonade stands sold more this summer",
    title: "Made-up News",
    address: "https://news.example.test/lemonade",
  },
  {
    claim: "Coffee carts paid down their loans",
    title: "Made-up Ledger",
    address: "https://ledger.example.test/coffee-carts",
  },
];

/** Checks the stand-in's answer from the web, with each link beside its claim. */
async function expectWebAnswer(page: Page, question: string) {
  const answer = saidOn(page).last();
  // Each link sits right after the claim it supports, in the Chatbot's words.
  await expect(answer).toHaveText(
    `Chatbot: Scripted reply 2: from the web, on “${question}”. ${webSources
      .map(({ claim, title }) => `${claim} ${title}.`)
      .join(" ")}`,
  );
  const links = answer.getByRole("link");
  await expect(links).toHaveCount(webSources.length);
  for (const [place, { title, address }] of webSources.entries()) {
    await expect(links.nth(place)).toHaveAccessibleName(title);
    await expect(links.nth(place)).toHaveAttribute("href", address);
  }
}

test("a question about today is answered with clickable links beside the claims they support, and the same links are there on reopening", async ({
  newStudent,
}) => {
  const { page } = newStudent;
  // The made-up sources' addresses lead nowhere real.
  await page
    .context()
    .route("https://*.example.test/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "A made-up source" }),
    );
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  const question = "How does this apply to companies today?";
  await ask(page, question);

  await expectWebAnswer(page, question);
  const opened = page.waitForEvent("popup");
  await saidOn(page).last().getByRole("link", { name: "Made-up News" }).click();
  await expect(await opened).toHaveURL(webSources[0].address);

  await page.reload();
  await expectWebAnswer(page, question);

  const answer = saidOn(page).last();
  await answer.getByRole("button", { name: "Save answer" }).click();
  await expect(
    answer.getByRole("button", { name: "Answer saved" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await page.getByRole("link", { name: /Chatbot answer/ }).click();
  const note = page.getByRole("region", { name: "Chatbot answer" });
  for (const { title, address } of webSources) {
    await expect(note.getByRole("link", { name: title })).toHaveAttribute(
      "href",
      address,
    );
  }
});

test("an opening and an ordinary Lesson question make zero web searches, counted from the route's own record, and show no links", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  /** The web searches each call made, as the usage records say. */
  const searchesOf = async () =>
    (await usageOf(email)).map(({ job, web_searches }) => ({
      job,
      web_searches,
    }));
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);
  await ask(page, "What is equity?");
  await expect(saidOn(page)).toHaveCount(3);

  // The stand-in searches the web whenever a turn offers it.
  expect(await searchesOf()).toEqual([
    { job: "teach", web_searches: 0 },
    { job: "judge today", web_searches: 0 },
    { job: "teach", web_searches: 0 },
  ]);
  await expect(conversationOn(page).getByRole("link")).toHaveCount(0);

  // The same count shows a search when a question about today is offered one.
  await ask(page, "And how does equity work today?");
  await expect(conversationOn(page).getByRole("link")).toHaveCount(2);
  expect((await searchesOf()).slice(3)).toEqual([
    { job: "judge today", web_searches: 0 },
    { job: "teach", web_searches: 1 },
  ]);
});

test("when it is unclear whether a message asks about today, the Chatbot asks the Student which they meant, and no search is made", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.goto(lessonOne);
  await expect(saidOn(page)).toHaveCount(1);

  const unclear = "Act out an unclear question: is that still true?";
  await ask(page, unclear);

  await expect(saidOn(page).last()).toHaveText(
    `Chatbot: Scripted reply 2: do you mean how “${unclear}” applies today, or the idea in this Lesson?`,
  );
  await expect(conversationOn(page).getByRole("link")).toHaveCount(0);
  const calls = await usageOf(email);
  expect(
    calls.slice(1).map(({ job, web_searches }) => ({ job, web_searches })),
  ).toEqual([
    { job: "judge today", web_searches: 0 },
    { job: "teach", web_searches: 0 },
  ]);

  // Once the Student says they meant today, the answer draws on the web.
  await ask(page, "How it applies today, please");
  await expect(saidOn(page).last().getByRole("link")).toHaveCount(2);
});

test("an opening that does not come through offers Try again, and then the Chatbot opens the Lesson", async ({
  newStudent,
}) => {
  const { email, page } = newStudent;
  await page.route(`**${lessonOne}/turn`, (route) => route.abort(), {
    times: 1,
  });

  await page.goto(lessonOne);

  await expect(noticeOn(page)).toContainText(
    "The Chatbot’s reply did not come through, so nothing was saved.",
  );
  await expect(saidOn(page)).toHaveCount(0);
  await noticeOn(page).getByRole("button", { name: "Try again" }).click();
  await expect(saidOn(page)).toHaveText([`Chatbot: ${opening}`]);
  expect((await savedFor(email)).exchanges).toHaveLength(1);
});
