import { afterEach, expect, test, vi } from "vitest";
import { aiServices, type TeachingTurn } from "@/ai-services/ai-services";
import type { Search } from "@/ai-services/searching";

const opening: TeachingTurn = {
  standingRules: "Speak first.",
  plan: "# Made-up Topic, Lesson 1: A lemonade stand",
  idea: { number: 1, of: 1, title: "What the stand earns" },
  passages: [],
  conversation: [],
  did: { kind: "opened" },
  search: async () => ({ outcome: "nothing found" }),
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
function inPlaceOfOpenAi(
  answer: (body: Record<string, unknown>, call: number) => Response,
) {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubEnv("VALUEIT_AI_SERVICES", "");
  vi.stubEnv("OPENAI_API_KEY", "not-a-key");
  vi.stubGlobal("fetch", async (url: unknown, request?: RequestInit) => {
    const body = JSON.parse(String(request?.body));
    sent.push({ url: String(url), body });
    return answer(body, sent.length);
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

  await aiServices().teach({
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

/** Stands where Voyage's servers would be, and keeps what was sent there. */
function inPlaceOfVoyage(answer?: (input: string[]) => Response) {
  const sent: {
    url: string;
    headers: Headers;
    body: { input: string[] } & Record<string, unknown>;
  }[] = [];
  vi.stubEnv("VALUEIT_AI_SERVICES", "");
  vi.stubEnv("VOYAGE_API_KEY", "not-a-voyage-key");
  vi.stubGlobal("fetch", async (url: unknown, request?: RequestInit) => {
    const body = JSON.parse(String(request?.body));
    sent.push({
      url: String(url),
      headers: new Headers(request?.headers),
      body,
    });
    return (answer ?? embedded)(body.input);
  });
  return sent;
}

/** A vector of 1,024 numbers that says which text it was made for. */
const vectorFor = (place: number) =>
  Array.from({ length: 1024 }, (_, index) => (index === 0 ? place : 0.5));

/** Vectors, as Voyage sends them back: in any order, each with its index. */
const embedded = (input: string[]) =>
  Response.json({
    object: "list",
    data: input
      .map((_, index) => ({
        object: "embedding",
        embedding: vectorFor(index),
        index,
      }))
      .toReversed(),
    model: "voyage-4-large",
    usage: { total_tokens: 10 * input.length },
  });

test("at import, the real path sends Voyage only the passages' text, with voyage-4-large, the setting for stored passages and 1,024 dimensions", async () => {
  const sent = inPlaceOfVoyage();

  const vectors = await aiServices().embedPassages([
    "Debt is owed.",
    "Equity is owned.",
  ]);

  expect(sent).toHaveLength(1);
  expect(sent[0].url).toBe("https://ai.mongodb.com/v1/embeddings");
  expect(sent[0].headers.get("authorization")).toBe("Bearer not-a-voyage-key");
  expect(sent[0].body).toEqual({
    input: ["Debt is owed.", "Equity is owned."],
    model: "voyage-4-large",
    input_type: "document",
    output_dimension: 1024,
  });
  // Each vector goes back to its own text, whatever order Voyage sends them in.
  expect(vectors).toEqual([vectorFor(0), vectorFor(1)]);
});

test("a long run of passages is sent to Voyage in parts it accepts, and comes back whole, in order", async () => {
  const sent = inPlaceOfVoyage();
  const texts = Array.from({ length: 300 }, (_, index) => `Passage ${index}`);

  const vectors = await aiServices().embedPassages(texts);

  expect(sent.length).toBeGreaterThan(1);
  expect(sent.flatMap(({ body }) => body.input)).toEqual(texts);
  expect(vectors).toHaveLength(300);
});

test("vectors that are missing, the wrong size or not numbers are refused, not kept", async () => {
  const replies = [
    () => Response.json({ data: [] }),
    () => Response.json({ data: [{ embedding: [0.1, 0.2], index: 0 }] }),
    () =>
      Response.json({
        data: [{ embedding: vectorFor(0).with(3, Number.NaN), index: 0 }],
      }),
    () => new Response("overloaded", { status: 503 }),
  ];
  for (const reply of replies) {
    inPlaceOfVoyage(reply);
    await expect(
      aiServices().embedPassages(["Debt is owed."]),
    ).rejects.toThrow();
  }
});

/** A pass that ends in searches, as the Responses API sends one back. */
const searching = (...asked: { call: string; name?: string; args: string }[]) =>
  Response.json({
    id: "resp_made_up",
    object: "response",
    status: "completed",
    output: [
      {
        type: "reasoning",
        id: "rs_searching",
        summary: [],
        encrypted_content: "the model's reasoning, sealed",
      },
      ...asked.map(({ call, name, args }) => ({
        type: "function_call",
        id: `fc_${call}`,
        call_id: call,
        name: name ?? "search_course_material",
        arguments: args,
        status: "completed",
      })),
    ],
  });

type Item = Record<string, unknown> & { type?: string };

const ofType = (input: unknown, type: string) =>
  (input as Item[]).filter((item) => item.type === type);

const madeUpPassage = {
  reference: "made-up/s3/debt-is-borrowed",
  kind: "video",
  class: "Made-up Class (2020)",
  session: "Session 3",
  place: { from: "2:00", to: "2:40" },
  text: "Debt is money the stand borrows and must pay back.",
  figures: null,
} as const;

test("the real path offers the model a search of this Lesson or this Topic, runs each search it asks for, and carries its reasoning and the outcome into the next pass", async () => {
  const sent = inPlaceOfOpenAi((_, call) =>
    call === 1
      ? searching({
          call: "call_debt",
          args: JSON.stringify({ phrase: "debt", reach: "this Lesson" }),
        })
      : answered("Debt is what the stand owes."),
  );
  const search = vi.fn(async () => ({
    outcome: "found" as const,
    passages: [madeUpPassage],
  }));

  const reply = await aiServices().teach({ ...question, search });

  expect(reply).toBe("Debt is what the stand owes.");
  expect(search).toHaveBeenCalledExactlyOnceWith({
    phrase: "debt",
    reach: "this Lesson",
  });
  expect(sent).toHaveLength(2);
  expect(sent[0].body).toMatchObject({
    store: false,
    include: ["reasoning.encrypted_content"],
    tool_choice: "auto",
    tools: [
      {
        type: "function",
        name: "search_course_material",
        strict: true,
        parameters: {
          type: "object",
          properties: {
            phrase: { type: "string" },
            reach: { type: "string", enum: ["this Lesson", "this Topic"] },
          },
          required: ["phrase", "reach"],
          additionalProperties: false,
        },
      },
    ],
  });
  // The second pass carries the first one's sealed reasoning, its call, and
  // what the search found, in that order, after the conversation so far.
  const next = sent[1].body.input as Item[];
  expect(next.slice(0, 3)).toEqual((sent[0].body.input as Item[]).slice(0, 3));
  expect(next.slice(-3)).toMatchObject([
    { type: "reasoning", encrypted_content: "the model's reasoning, sealed" },
    { type: "function_call", call_id: "call_debt" },
    { type: "function_call_output", call_id: "call_debt" },
  ]);
  const [{ output }] = ofType(next, "function_call_output");
  expect(output).toContain("found");
  expect(output).toContain(
    "Debt is money the stand borrows and must pay back.",
  );
  expect(output).toContain('reference="made-up/s3/debt-is-borrowed"');
});

test("the model is told how to search, and to keep to the Lesson Plan and claim no match on anything but found", async () => {
  const outcomes = [
    "nothing found",
    "unavailable",
    "badly asked",
    "over the limit",
  ] as const;
  const sent = inPlaceOfOpenAi((_, call) =>
    call === 1
      ? searching(
          ...outcomes.map((_, index) => ({
            call: `call_${index}`,
            args: JSON.stringify({ phrase: "debt", reach: "this Topic" }),
          })),
        )
      : answered("Back to the Lesson Plan."),
  );
  const search = vi.fn();
  for (const outcome of outcomes) search.mockResolvedValueOnce({ outcome });

  await aiServices().teach({ ...question, search });

  const { instructions } = sent[0].body as Sent;
  expect(instructions).toContain("search_course_material");
  expect(instructions).toContain("up to 3 times in a turn");
  expect(instructions).toContain(
    "On anything but found, keep teaching from the Lesson Plan, and never say a search found something.",
  );
  const told = ofType(sent[1].body.input, "function_call_output");
  expect(told.map(({ call_id }) => call_id)).toEqual([
    "call_0",
    "call_1",
    "call_2",
    "call_3",
  ]);
  told.forEach(({ output }, index) => {
    expect(output).toContain(outcomes[index]);
    expect(output).toContain(
      "Keep teaching from the Lesson Plan, and do not say a search found anything.",
    );
    expect(output).not.toContain("<passage");
  });
});

test("a search the model writes badly, or a tool it does not have, still counts against the turn, with no phrase to search for", async () => {
  const sent = inPlaceOfOpenAi((_, call) =>
    call === 1
      ? searching(
          { call: "call_broken", args: "{phrase: debt" },
          { call: "call_other", name: "open_lesson_two", args: "{}" },
        )
      : answered("Back to the Lesson Plan."),
  );
  const search = vi.fn<Search>(async () => ({ outcome: "badly asked" }));

  await aiServices().teach({ ...question, search });

  expect(search).toHaveBeenCalledTimes(2);
  for (const [asked] of search.mock.calls) {
    expect((asked as { phrase?: unknown } | undefined)?.phrase).toBeUndefined();
  }
  const told = ofType(sent[1].body.input, "function_call_output");
  expect(told.map(({ call_id }) => call_id)).toEqual([
    "call_broken",
    "call_other",
  ]);
  for (const { output } of told) expect(output).toContain("badly asked");
});

test("the model gets at most four passes in a turn, and on the last it can only answer", async () => {
  const sent = inPlaceOfOpenAi((body) =>
    body.tool_choice === "none"
      ? answered("Here is what I can say from the Lesson Plan.")
      : searching({
          call: "call_again",
          args: JSON.stringify({ phrase: "debt", reach: "this Topic" }),
        }),
  );
  const search = vi.fn(async () => ({
    outcome: "found" as const,
    passages: [madeUpPassage],
  }));

  const reply = await aiServices().teach({ ...question, search });

  expect(reply).toBe("Here is what I can say from the Lesson Plan.");
  expect(sent.map(({ body }) => body.tool_choice)).toEqual([
    "auto",
    "auto",
    "auto",
    "none",
  ]);
  expect(search).toHaveBeenCalledTimes(3);
});

test("a last pass that still asks for a search, with no words, is a failure, not an answer", async () => {
  const sent = inPlaceOfOpenAi(() =>
    searching({
      call: "call_again",
      args: JSON.stringify({ phrase: "debt", reach: "this Topic" }),
    }),
  );
  const search = vi.fn(async () => ({ outcome: "over the limit" as const }));

  await expect(aiServices().teach({ ...question, search })).rejects.toThrow();
  expect(sent).toHaveLength(4);
});

test("a search phrase goes to Voyage alone, with the setting for search phrases", async () => {
  const sent = inPlaceOfVoyage();

  const vector = await aiServices().embedSearchPhrase(
    "operating income",
    new AbortController().signal,
  );

  expect(sent).toHaveLength(1);
  expect(sent[0].body).toEqual({
    input: ["operating income"],
    model: "voyage-4-large",
    input_type: "query",
    output_dimension: 1024,
  });
  expect(vector).toEqual(vectorFor(0));
});
