import { afterEach, expect, test, vi } from "vitest";
import { aiServices, type TeachingTurn } from "@/ai-services/ai-services";
import type { TestIntuition } from "@/lesson-plans/read-lesson-plan";

const opening: TeachingTurn = {
  standingRules: "Speak first.",
  plan: "# Made-up Topic, Lesson 1: A lemonade stand",
  idea: {
    number: 1,
    of: 1,
    title: "What the stand earns",
    widgetBrief: "W1",
  },
  buildingBlocks: "A labelled slider with its number.",
  onScreen: [],
  conversation: [],
  did: { kind: "opened" },
};

const question: TeachingTurn = {
  ...opening,
  conversation: [
    {
      idea: 1,
      did: { kind: "opened" },
      reply: "Welcome to the stand.",
      amountsSet: [],
    },
  ],
  did: { kind: "said", words: "What is profit?" },
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("the scripted stand-in cannot be chosen on Production", () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VALUEIT_AI_SERVICES", "stand-in");

  expect(() => aiServices()).toThrow("cannot be chosen on Production");
});

test("outside Production the stand-in gives the same scripted reply every time, and calls nobody", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VALUEIT_AI_SERVICES", "stand-in");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);

  const replies = [
    await aiServices().teach(opening),
    await aiServices().teach(opening),
    await aiServices().teach(question),
  ];

  expect(replies).toEqual([
    "Scripted reply 1: opening idea 1, “What the stand earns”.",
    "Scripted reply 1: opening idea 1, “What the stand earns”.",
    "Scripted reply 2: you said “What is profit?”.",
  ]);
  expect(fetch).not.toHaveBeenCalled();
});

/** Stands where OpenAI's servers would be, and keeps what was sent there. */
function inPlaceOfOpenAi(answer: () => Response) {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubEnv("VALUEIT_AI_SERVICES", "");
  vi.stubEnv("OPENAI_API_KEY", "not-a-key");
  vi.stubGlobal("fetch", async (url: unknown, request?: RequestInit) => {
    sent.push({ url: String(url), body: JSON.parse(String(request?.body)) });
    return answer();
  });
  return sent;
}

/** A finished reply, as the Responses API sends one back. */
const answered = (words: string) =>
  Response.json({
    id: "resp_made_up",
    object: "response",
    status: "completed",
    output: [
      { type: "reasoning", id: "rs_made_up", summary: [] },
      {
        type: "message",
        id: "msg_made_up",
        role: "assistant",
        status: "completed",
        content: [{ type: "output_text", text: words, annotations: [] }],
      },
    ],
  });

test("the real path sends store: false, the chosen model and the named effort, with no paid call", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Welcome to the stand."));

  const reply = await aiServices().teach(opening);

  expect(sent).toHaveLength(1);
  expect(sent[0].url).toBe("https://api.openai.com/v1/responses");
  expect(sent[0].body).toMatchObject({
    model: "gpt-6.2-sol",
    reasoning: { effort: "xhigh" },
    service_tier: "default",
    store: false,
  });
  expect(reply).toBe("Welcome to the stand.");
});

type Sent = {
  instructions: string;
  input: { role: string; content: string }[];
};

test("the real path sends the standing rules, the Plan, the current idea and the conversation so far", async () => {
  const sent = inPlaceOfOpenAi(() => answered("What is left of sales."));

  await aiServices().teach(question);

  const { instructions, input } = sent[0].body as Sent;
  expect(instructions).toContain("Speak first.");
  expect(instructions).toContain("# Made-up Topic, Lesson 1: A lemonade stand");
  expect(instructions).toContain("idea 1 of 1: What the stand earns");
  expect(instructions).toContain("Its Widget brief is W1.");
  // The Chatbot's saved reply, then the Student's new message, as they happened.
  expect(input.slice(-2)).toMatchObject([
    { role: "assistant", content: "Welcome to the stand." },
    { role: "user", content: "What is profit?" },
  ]);
  // Opening the Lesson was not something the Student said.
  expect(input.filter(({ role }) => role === "user")).toHaveLength(1);
});

test("the real path sends the description of the Building blocks with every turn", async () => {
  const sent = inPlaceOfOpenAi(() => answered("What is left of sales."));

  await aiServices().teach(opening);
  await aiServices().teach(question);

  for (const { body } of sent) {
    expect((body as Sent).instructions).toContain(
      "A labelled slider with its number.",
    );
  }
  expect(sent).toHaveLength(2);
});

test("the real path sends the Widget on screen, with the amounts the Student left on it", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Sales are 1,200 now."));
  const messages = [
    {
      version: "1.0" as const,
      createSurface: { surfaceId: "W1", catalogId: "made-up" },
    },
  ];

  await aiServices().teach({
    ...question,
    onScreen: [{ surfaceId: "W1", messages, amounts: { sales: 1200 } }],
  });

  const { instructions } = sent[0].body as Sent;
  expect(instructions).toContain(JSON.stringify(messages));
  expect(instructions).toContain('{"sales":1200}');
});

test("on an opening the real path tells the model what the Student did, with no words in the Student's name", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Welcome to the stand."));

  await aiServices().teach(opening);

  const { input } = sent[0].body as Sent;
  expect(input.length).toBeGreaterThan(0);
  expect(input.filter(({ role }) => role === "user")).toHaveLength(0);
});

test("a call that fails is not made again by itself", async () => {
  const sent = inPlaceOfOpenAi(
    () => new Response("overloaded", { status: 503 }),
  );

  await expect(aiServices().teach(opening)).rejects.toThrow();
  expect(sent).toHaveLength(1);
});

test("a reply with no words is a failure, not an answer", async () => {
  inPlaceOfOpenAi(() => answered(""));

  await expect(aiServices().teach(opening)).rejects.toThrow();
});

/** The made-up Plan's Test intuition, as the Plan check reads it. */
const salesRise: TestIntuition = {
  number: 1,
  afterIdea: 1,
  widgetBrief: "W1",
  question: "Sales rise by 100. What happens to profit?",
  answers: [
    {
      letter: "a",
      text: "It rises by 100.",
      right: true,
      showsWhy: { text: "W1 with sales at 1,100.", widgetBriefs: ["W1"] },
    },
    {
      letter: "b",
      text: "It stays the same.",
      right: false,
      mistake: "Profit is fixed.",
      showsWhy: { text: "W1: the Chatbot moves sales.", widgetBriefs: ["W1"] },
    },
    {
      letter: "c",
      text: "It falls.",
      right: false,
      mistake: "Selling more costs more.",
      showsWhy: { text: "W1, with the lemons fixed.", widgetBriefs: ["W1"] },
    },
    {
      letter: "d",
      text: "It doubles.",
      right: false,
      mistake: "Profit grows in step with sales.",
      showsWhy: { text: "W1 at 2,000.", widgetBriefs: ["W1"] },
    },
  ],
};

/** What the model was told last, in the last call made to it. */
const lastSent = (sent: { body: Record<string, unknown> }[]) =>
  (sent[sent.length - 1].body as Sent).input.at(-1);

test("on a pick the real path tells the model which answer, how ValueIt marked it, and what the Plan gives to explain it with", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Watch profit as sales move."));

  await aiServices().teach({
    ...question,
    testIntuition: { asked: salesRise, picks: [] },
    did: {
      kind: "picked",
      testIntuition: 1,
      answer: "b",
      text: "It stays the same.",
      right: false,
    },
  });

  const told = lastSent(sent);
  expect(told?.role).toBe("developer");
  expect(told?.content).toContain(
    'The Student picked answer b to Test intuition 1: "It stays the same." ValueIt has marked it wrong.',
  );
  // The Widget brief the Plan names for that answer, and the mistake.
  expect(told?.content).toContain("W1: the Chatbot moves sales.");
  expect(told?.content).toContain("Profit is fixed.");
  // Where the Test intuition stands, this pick counted: still to get right.
  const { instructions } = sent[0].body as Sent;
  expect(instructions).toContain(
    "So far the Student has picked b, each wrong.",
  );
  expect(instructions).toContain("hint, and never give the answer");
});

test("on a right pick the real path asks the model to say why it is right, and says the Student can go on", async () => {
  const sent = inPlaceOfOpenAi(() =>
    answered("Yes: every sale adds to profit."),
  );

  await aiServices().teach({
    ...question,
    testIntuition: {
      asked: salesRise,
      picks: [
        {
          kind: "picked",
          testIntuition: 1,
          answer: "b",
          text: "It stays the same.",
          right: false,
        },
      ],
    },
    did: {
      kind: "picked",
      testIntuition: 1,
      answer: "a",
      text: "It rises by 100.",
      right: true,
    },
  });

  expect(lastSent(sent)?.content).toContain(
    'ValueIt has marked it right. Say why it is right, using what the Plan gives for this answer under "What shows why": W1 with sales at 1,100.',
  );
  const { instructions } = sent[0].body as Sent;
  expect(instructions).toContain(
    "The Student has picked the right answer to Test intuition 1.",
  );
  expect(instructions).not.toContain("never give the answer");
});

test("I'm stuck and Go on reach the model as what the Student did, with no words in the Student's name", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Here is a way in."));

  await aiServices().teach({
    ...question,
    testIntuition: { asked: salesRise, picks: [] },
    did: { kind: "stuck" },
  });
  await aiServices().teach({
    ...opening,
    idea: { ...opening.idea, number: 2, of: 2 },
    conversation: question.conversation,
  });

  const [stuck, wentOn] = sent.map(({ body }) => body as Sent);
  expect(stuck.input.at(-1)).toEqual({
    role: "developer",
    content:
      "The Student has pressed I'm stuck. Help them on, without their having to say what they are stuck on.",
  });
  expect(stuck.instructions).toContain(
    "The Student has not picked an answer yet. Until they pick the right one, hint, and never give the answer.",
  );
  expect(wentOn.input.at(-1)).toEqual({
    role: "developer",
    content: "The Student has pressed Go on. Speak first: open idea 2.",
  });
  expect(wentOn.instructions).toContain("This idea has no Test intuition.");
  for (const { input } of [stuck, wentOn]) {
    expect(input.filter(({ role }) => role === "user")).toHaveLength(0);
  }
});

test("once the Student has reached What to keep, the real path tells the model the Lesson is finished", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Well done."));

  await aiServices().teach({
    ...question,
    testIntuition: {
      asked: salesRise,
      picks: [
        {
          kind: "picked",
          testIntuition: 1,
          answer: "a",
          text: "It rises by 100.",
          right: true,
        },
      ],
    },
    finished: true,
  });

  const { instructions } = sent[0].body as Sent;
  expect(instructions).toContain(
    'The Student has finished the Lesson: they got every Test intuition right and went on to "What to keep"',
  );
  expect(instructions).not.toContain("press Go on");
});
