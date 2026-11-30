import { afterEach, expect, test, vi } from "vitest";
import { aiServices, type TeachingTurn } from "@/ai-services/ai-services";
import { scriptedWidgets } from "@/ai-services/scripted-widgets";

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
  conversation: [],
  did: { kind: "opened" },
};

const question: TeachingTurn = {
  ...opening,
  conversation: [
    { idea: 1, did: { kind: "opened" }, reply: "Welcome to the stand." },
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

test("on an opening the real path tells the model what the Student did, with no words in the Student's name", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Welcome to the stand."));

  await aiServices().teach(opening);

  const { input } = sent[0].body as Sent;
  expect(input.length).toBeGreaterThan(0);
  expect(input.filter(({ role }) => role === "user")).toHaveLength(0);
});

test("a repair call sends the reply whose Widget failed and the reason it failed, after what the Student did", async () => {
  const sent = inPlaceOfOpenAi(() => answered("<a2ui-json>[]</a2ui-json>"));
  const failed = "Here is the stand.\n<a2ui-json>[]</a2ui-json>";
  const reason =
    "/sales is in the data model, but no AmountSlider changes it: a worked-out figure is stored as an input.";

  await aiServices().teach({ ...question, repair: { reply: failed, reason } });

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

  await expect(aiServices().teach(opening)).rejects.toThrow("incomplete");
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
