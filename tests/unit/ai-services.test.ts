import { afterEach, expect, test, vi } from "vitest";
import { modelPath, type TeachingTurn } from "@/ai-services/ai-services";
import { scriptedWidgets } from "@/ai-services/scripted-widgets";
import type { TestIntuition } from "@/lesson-plans/read-lesson-plan";

const opening: TeachingTurn = {
  standingRules: "Speak first.",
  plan: "# Made-up Topic, Lesson 1: A lemonade stand",
  idea: {
    number: 1,
    of: 1,
    title: "What the stand earns",
    // A brief the stand-in has no Widget scripted for: it answers in words.
    widgetBrief: "W9",
  },
  passages: [],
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
      ended: "answered",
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

  expect(() => modelPath()).toThrow("cannot be chosen on Production");
});

test("outside Production the stand-in gives the same scripted reply every time, and calls nobody", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VALUEIT_AI_SERVICES", "stand-in");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);

  const replies = [
    await modelPath().teach(opening),
    await modelPath().teach(opening),
    await modelPath().teach(question),
  ];

  expect(replies.map(({ result }) => result)).toEqual([
    {
      ended: "answered",
      reply: "Scripted reply 1: opening idea 1, “What the stand earns”.",
    },
    {
      ended: "answered",
      reply: "Scripted reply 1: opening idea 1, “What the stand earns”.",
    },
    {
      ended: "answered",
      reply: "Scripted reply 2: you said “What is profit?”.",
    },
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

  const { result } = await modelPath().teach(opening);

  expect(sent).toHaveLength(1);
  expect(sent[0].url).toBe("https://api.openai.com/v1/responses");
  expect(sent[0].body).toMatchObject({
    model: "gpt-6.2-sol",
    reasoning: { effort: "xhigh" },
    service_tier: "default",
    store: false,
  });
  expect(result).toEqual({ ended: "answered", reply: "Welcome to the stand." });
});

type Sent = {
  instructions: string;
  input: { role: string; content: string }[];
};

test("the real path sends the standing rules, the Plan, the current idea and the conversation so far", async () => {
  const sent = inPlaceOfOpenAi(() => answered("What is left of sales."));

  await modelPath().teach(question);

  const { instructions, input } = sent[0].body as Sent;
  expect(instructions).toContain("Speak first.");
  expect(instructions).toContain("# Made-up Topic, Lesson 1: A lemonade stand");
  expect(instructions).toContain("idea 1 of 1: What the stand earns");
  expect(instructions).toContain("Its Widget brief is W9.");
  // The Chatbot's saved reply, then the Student's new message, as they happened.
  expect(input.slice(-2)).toMatchObject([
    { role: "assistant", content: "Welcome to the stand." },
    { role: "user", content: "What is profit?" },
  ]);
  // Opening the Lesson was not something the Student said.
  expect(input.filter(({ role }) => role === "user")).toHaveLength(1);
});

test("the real path gives the model the idea's named passages, in the Plan's order, to teach from and never to show as a source", async () => {
  const sent = inPlaceOfOpenAi(() => answered("What is left of sales."));
  const common = { class: "Made-up Class (2020)", session: "Session 2" };

  await modelPath().teach({
    ...question,
    passages: [
      {
        ...common,
        reference: "made-up/s2/stand-figures",
        kind: "workbook",
        place: { sheet: "Year" },
        text: "The made-up stand's year",
        figures: [
          { label: "Sales", value: 1_234.5, unit: "$", cell: "B4" },
          { label: "Net income", value: -12, unit: "$", cell: "B9" },
        ],
      },
      {
        ...common,
        reference: "made-up/s2/profit-is-left-over",
        kind: "video",
        place: { from: "4:05", to: "5:10" },
        text: "Profit is what is left of sales once the lemons are paid for.",
        figures: null,
      },
    ],
  });

  const { instructions, input } = sent[0].body as Sent;
  const figures = instructions.indexOf("Sales: 1234.5 $ (cell B4)");
  const words = instructions.indexOf(
    "Profit is what is left of sales once the lemons are paid for.",
  );
  expect(figures).toBeGreaterThan(-1);
  expect(words).toBeGreaterThan(figures);
  expect(instructions).toContain("Net income: -12 $ (cell B9)");
  expect(instructions).toContain("Made-up Class (2020), Session 2, 4:05–5:10");
  expect(instructions).toContain(
    "Never show a passage to the Student as a source",
  );
  // They reach the model as ValueIt's briefing, never as words in the conversation.
  expect(JSON.stringify(input)).not.toContain("lemons are paid for");
});

test("the real path sends the description of the Building blocks with every turn", async () => {
  const sent = inPlaceOfOpenAi(() => answered("What is left of sales."));

  await modelPath().teach(opening);
  await modelPath().teach(question);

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

  await modelPath().teach({
    ...question,
    onScreen: [{ surfaceId: "W1", messages, amounts: { sales: 1200 } }],
  });

  const { instructions } = sent[0].body as Sent;
  expect(instructions).toContain(JSON.stringify(messages));
  expect(instructions).toContain('{"sales":1200}');
});

test("on an opening the real path tells the model what the Student did, with no words in the Student's name", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Welcome to the stand."));

  await modelPath().teach(opening);

  const { input } = sent[0].body as Sent;
  expect(input.length).toBeGreaterThan(0);
  expect(input.filter(({ role }) => role === "user")).toHaveLength(0);
});

test("a repair call sends the reply whose Widget failed and the reason it failed, after what the Student did", async () => {
  const sent = inPlaceOfOpenAi(() => answered("<a2ui-json>[]</a2ui-json>"));
  const failed = "Here is the stand.\n<a2ui-json>[]</a2ui-json>";
  const reason =
    "/sales is in the data model, but no AmountSlider changes it: a worked-out figure is stored as an input.";

  await modelPath().teach({ ...question, repair: { reply: failed, reason } });

  expect(sent).toHaveLength(1);
  const { input } = sent[0].body as Sent;
  expect(input.slice(-3)).toMatchObject([
    { role: "user", content: "What is profit?" },
    { role: "assistant", content: failed },
    { role: "developer", content: expect.stringContaining(reason) },
  ]);
  expect(input.at(-1)?.content).toContain("Send the Widget again");
});

test("a reply OpenAI reports cut short is not handed on, however whole its Widget looks", async () => {
  const whole = `Here is the stand.\n<a2ui-json>\n${JSON.stringify(
    scriptedWidgets.W2,
  )}\n</a2ui-json>`;
  inPlaceOfOpenAi(() =>
    Response.json({
      id: "resp_made_up",
      object: "response",
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
      output: [
        {
          type: "message",
          id: "msg_made_up",
          role: "assistant",
          status: "incomplete",
          content: [{ type: "output_text", text: whole, annotations: [] }],
        },
      ],
    }),
  );

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({ ended: "try again", because: "cut short" });
});

test("a call OpenAI fails comes back as try again, and is not made again by itself", async () => {
  const sent = inPlaceOfOpenAi(
    () => new Response("overloaded", { status: 503 }),
  );

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({ ended: "try again", because: "failed" });
  expect(sent).toHaveLength(1);
});

test("a reply with no words comes back as try again, not an answer", async () => {
  inPlaceOfOpenAi(() => answered("  "));

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({ ended: "try again", because: "empty" });
});

/** A reply in which the model refused, as the Responses API sends one back. */
const refused = (words: string) =>
  Response.json({
    id: "resp_made_up",
    object: "response",
    status: "completed",
    output: [
      {
        type: "message",
        id: "msg_made_up",
        role: "assistant",
        status: "completed",
        content: [{ type: "refusal", refusal: words }],
      },
    ],
  });

test("a refusal from the model comes back as declined, with the model's words", async () => {
  inPlaceOfOpenAi(() => refused("I can't help with that."));

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({
    ended: "declined",
    reply: "I can't help with that.",
  });
});

test("a reply cut short comes back as try again", async () => {
  inPlaceOfOpenAi(() =>
    Response.json({
      id: "resp_made_up",
      object: "response",
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
      output: [
        {
          type: "message",
          id: "msg_made_up",
          role: "assistant",
          status: "incomplete",
          content: [
            { type: "output_text", text: "Profit is what", annotations: [] },
          ],
        },
      ],
    }),
  );

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({ ended: "try again", because: "cut short" });
});

test("a failed connection comes back as try again, and is not made again by itself", async () => {
  const sent = inPlaceOfOpenAi(() => {
    throw new TypeError("fetch failed");
  });

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({ ended: "try again", because: "failed" });
  expect(sent).toHaveLength(1);
});

/** OpenAI's answer when the project's spending limit stops a request. */
const overTheLimit = () =>
  Response.json(
    {
      error: {
        message: "You exceeded your current quota.",
        type: "insufficient_quota",
        param: null,
        code: "insufficient_quota",
      },
    },
    { status: 429 },
  );

test("a request OpenAI stops, as at the spending limit, comes back as stopped, and is not made again by itself", async () => {
  const sent = inPlaceOfOpenAi(overTheLimit);

  const { result } = await modelPath().teach(opening);

  expect(result).toEqual({ ended: "try again", because: "stopped" });
  expect(sent).toHaveLength(1);
});

test("the real path reports how much each call used, and nothing when no reply came back", async () => {
  inPlaceOfOpenAi(() =>
    Response.json({
      id: "resp_made_up",
      object: "response",
      status: "completed",
      output: [
        {
          type: "message",
          id: "msg_made_up",
          role: "assistant",
          status: "completed",
          content: [{ type: "output_text", text: "Welcome.", annotations: [] }],
        },
      ],
      usage: {
        input_tokens: 5120,
        input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
        output_tokens: 2048,
        output_tokens_details: { reasoning_tokens: 1900 },
        total_tokens: 7168,
      },
    }),
  );
  const answeredCall = await modelPath().teach(opening);

  inPlaceOfOpenAi(overTheLimit);
  const stoppedCall = await modelPath().teach(opening);

  expect(answeredCall.used).toEqual({ inputTokens: 5120, outputTokens: 2048 });
  expect(stoppedCall.used).toBeUndefined();
});

test("whatever OpenAI answers, each turn is one request naming the chosen model, with no other model tried after it", async () => {
  const answers = {
    answered: () => answered("Welcome to the stand."),
    refused: () => refused("I can't help with that."),
    "came back empty": () => answered(""),
    "failed in OpenAI": () => new Response("overloaded", { status: 503 }),
    "was stopped": overTheLimit,
    "lost the connection": () => {
      throw new TypeError("fetch failed");
    },
  };

  for (const [what, answer] of Object.entries(answers)) {
    const sent = inPlaceOfOpenAi(answer);
    await modelPath().teach(question);

    expect(
      sent.map(({ body }) => body.model),
      `when the call ${what}`,
    ).toEqual(["gpt-6.2-sol"]);
  }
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

  await modelPath().teach({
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

  await modelPath().teach({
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

  await modelPath().teach({
    ...question,
    testIntuition: { asked: salesRise, picks: [] },
    did: { kind: "stuck" },
  });
  await modelPath().teach({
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

  await modelPath().teach({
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

test("the note job updates the earlier note from the finished conversation in a single private call", async () => {
  const sent = inPlaceOfOpenAi(() =>
    answered("Moving the sales slider helped."),
  );
  const { result } = await modelPath().writeStudentNote({
    previousTeachingNote: "Sales and profit were hard to distinguish.",
    conversation: question.conversation,
  });
  expect(result).toBe("Moving the sales slider helped.");
  expect(sent).toHaveLength(1);
  expect(sent[0].body).toMatchObject({
    model: "gpt-6.2-sol",
    reasoning: { effort: "xhigh" },
    store: false,
    service_tier: "default",
  });
  expect(JSON.stringify(sent[0].body.input)).toContain(
    "Sales and profit were hard to distinguish.",
  );
  expect(JSON.stringify(sent[0].body.input)).toContain("Welcome to the stand.");
});

test("the teaching call receives the private note and withholds a reply that quotes it", async () => {
  const studentNote = "Costs were hard to follow. Moving sales helped.";
  const sent = inPlaceOfOpenAi(() =>
    answered("Welcome. COSTS were hard to follow.\n\nMoving sales helped."),
  );
  const { result } = await modelPath().teach({ ...opening, studentNote });
  expect(sent[0].body.instructions).toContain(studentNote);
  expect(result).toEqual({ ended: "try again", because: "failed" });
});
