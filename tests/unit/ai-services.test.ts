import { afterEach, expect, test, vi } from "vitest";
import { modelPath, type TeachingTurn } from "@/ai-services/ai-services";
import { effort } from "@/ai-services/model-jobs";
import { scriptedWidgets } from "@/ai-services/scripted-widgets";
import type { Search } from "@/ai-services/searching";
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
  search: async () => ({ outcome: "nothing found" }),
};

const question: TeachingTurn = {
  ...opening,
  conversation: [
    {
      place: 1,
      idea: 1,
      did: { kind: "opened" },
      ended: "answered",
      reply: "Welcome to the stand.",
      citations: [],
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
      citations: [],
    },
    {
      ended: "answered",
      reply: "Scripted reply 1: opening idea 1, “What the stand earns”.",
      citations: [],
    },
    {
      ended: "answered",
      reply: "Scripted reply 2: you said “What is profit?”.",
      citations: [],
    },
  ]);
  const judged = await modelPath().judgeToday({ words: "Is it so today?" });
  expect(judged.result).toEqual({ ended: "judged", aboutToday: "today" });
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

  const { result } = await modelPath().teach(opening);

  expect(sent).toHaveLength(1);
  expect(sent[0].url).toBe("https://api.openai.com/v1/responses");
  expect(sent[0].body).toMatchObject({
    model: "gpt-6.2-sol",
    reasoning: { effort: "xhigh" },
    service_tier: "default",
    store: false,
  });
  expect(result).toEqual({
    ended: "answered",
    reply: "Welcome to the stand.",
    citations: [],
  });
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
    citations: [],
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

  expect(answeredCall.used).toEqual({
    inputTokens: 5120,
    outputTokens: 2048,
    webSearches: 0,
  });
  expect(stoppedCall.used).toBeUndefined();
});

test("the real path reports how many web searches the model made", async () => {
  const search = (id: string) => ({
    type: "web_search_call",
    id,
    status: "completed",
    action: { type: "search", queries: ["lemonade stands this summer"] },
  });
  inPlaceOfOpenAi(() =>
    Response.json({
      id: "resp_made_up",
      object: "response",
      status: "completed",
      output: [
        search("ws_made_up_1"),
        search("ws_made_up_2"),
        {
          type: "message",
          id: "msg_made_up",
          role: "assistant",
          status: "completed",
          content: [
            { type: "output_text", text: "Stands sold more.", annotations: [] },
          ],
        },
      ],
    }),
  );

  const { used } = await modelPath().teach(today);

  expect(used?.webSearches).toBe(2);
});

const today: TeachingTurn = {
  ...question,
  did: { kind: "said", words: "How do stands do this summer?" },
  aboutToday: "today",
};

test("a question about today offers the real path OpenAI's own web search, on the open web with no list of sites", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Stands sold more."));

  await modelPath().teach(today);

  expect(sent[0].body.tools).toContainEqual({ type: "web_search" });
});

test("an opening, an ordinary question and an unclear one offer no web search", async () => {
  const turns: TeachingTurn[] = [
    opening,
    { ...question, aboutToday: "not today" },
    { ...question, aboutToday: "unclear" },
  ];
  for (const turn of turns) {
    const sent = inPlaceOfOpenAi(() => answered("Welcome to the stand."));

    await modelPath().teach(turn);

    expect(sent[0].body.tools).not.toContainEqual(
      expect.objectContaining({ type: "web_search" }),
    );
  }
});

test("when it is unclear whether the Student asks about today, the teaching call is told to ask which they meant", async () => {
  const sent = inPlaceOfOpenAi(() => answered("Today, or in the Lesson?"));

  await modelPath().teach({ ...question, aboutToday: "unclear" });

  expect((sent[0].body as Sent).instructions).toContain(
    "Ask the Student which they meant",
  );
});

/** A reply that drew on the web, as the Responses API sends one back. */
const fromTheWeb = (
  parts: {
    text: string;
    annotations: Record<string, unknown>[];
  }[],
) =>
  Response.json({
    id: "resp_made_up",
    object: "response",
    status: "completed",
    output: [
      {
        type: "web_search_call",
        id: "ws_made_up",
        status: "completed",
        action: { type: "search", queries: ["lemonade stands this summer"] },
      },
      {
        type: "message",
        id: "msg_made_up",
        role: "assistant",
        status: "completed",
        content: parts.map((part) => ({ type: "output_text", ...part })),
      },
    ],
  });

const urlCitation = (
  start_index: number,
  end_index: number,
  title: string,
  url: string,
) => ({ type: "url_citation", start_index, end_index, title, url });

/**
 * A web citation of `cited`, where it sits in one part of OpenAI's reply.
 * OpenAI counts places in characters, so an emoji is one.
 */
function citing(text: string, cited: string, title: string, url: string) {
  const start = Array.from(text.slice(0, text.indexOf(cited))).length;
  return urlCitation(start, start + Array.from(cited).length, title, url);
}

test("the real path keeps each web citation's place in the reply, its title and its address", async () => {
  const first = "\n Stands sold more ([news.example](https://news.example/a)).";
  const second =
    " Carts 🚀 borrowed less ([ledger.example](https://ledger.example/b)).";
  inPlaceOfOpenAi(() =>
    fromTheWeb([
      {
        text: first,
        annotations: [
          citing(
            first,
            "([news.example](https://news.example/a))",
            "Made-up News",
            "https://news.example/a",
          ),
        ],
      },
      {
        text: second,
        annotations: [
          citing(
            second,
            "([ledger.example](https://ledger.example/b))",
            "Made-up Ledger",
            "https://ledger.example/b",
          ),
        ],
      },
    ]),
  );

  const { result } = await modelPath().teach(today);

  if (result.ended !== "answered") throw new Error(`${result.ended}`);
  expect(result.reply).toBe(
    "Stands sold more ([news.example](https://news.example/a)). Carts 🚀 borrowed less ([ledger.example](https://ledger.example/b)).",
  );
  expect(
    result.citations.map(({ start, end, title, address }) => ({
      cited: result.reply.slice(start, end),
      title,
      address,
    })),
  ).toEqual([
    {
      cited: "([news.example](https://news.example/a))",
      title: "Made-up News",
      address: "https://news.example/a",
    },
    {
      cited: "([ledger.example](https://ledger.example/b))",
      title: "Made-up Ledger",
      address: "https://ledger.example/b",
    },
  ]);
});

test("only web pages are kept as sources: a file, course material or an address that is not a web page never is", async () => {
  const text = "Stands sold more. Carts borrowed less. Tills rang.";
  inPlaceOfOpenAi(() =>
    fromTheWeb([
      {
        text,
        annotations: [
          { type: "file_citation", file_id: "file_made_up", index: 16 },
          urlCitation(17, 17, "Made-up News", "https://news.example/a"),
          {
            type: "container_file_citation",
            container_id: "cntr_made_up",
            file_id: "cfile_made_up",
            filename: "lesson-material.txt",
            start_index: 0,
            end_index: 16,
          },
          urlCitation(38, 38, "Not a page", "javascript:alert(1)"),
          { type: "file_path", file_id: "file_made_up", index: 50 },
        ],
      },
    ]),
  );

  const { result } = await modelPath().teach(today);

  if (result.ended !== "answered") throw new Error(`${result.ended}`);
  expect(result.citations).toEqual([
    {
      start: 17,
      end: 17,
      title: "Made-up News",
      address: "https://news.example/a",
    },
  ]);
});

/** The judgement, as the Responses API sends back the structured reply. */
const judgement = (aboutToday: string) =>
  answered(JSON.stringify({ aboutToday }));

test("judging whether a message asks about today is its own model job, with its own effort setting, no web search and nothing kept by OpenAI", async () => {
  const sent = inPlaceOfOpenAi(() => judgement("today"));

  const { result } = await modelPath().judgeToday({
    words: "And these days?",
    answering: "Welcome to the stand.",
  });

  expect(result).toEqual({ ended: "judged", aboutToday: "today" });
  expect(sent).toHaveLength(1);
  expect(effort).toHaveProperty("judge today");
  expect(sent[0].body).toMatchObject({
    model: "gpt-6.2-sol",
    reasoning: { effort: effort["judge today"] },
    service_tier: "default",
    store: false,
    text: { format: { type: "json_schema", strict: true } },
  });
  expect(sent[0].body).not.toHaveProperty("tools");
  // The Chatbot's last words, which the message may answer, then the message.
  expect((sent[0].body as Sent).input).toMatchObject([
    { role: "assistant", content: "Welcome to the stand." },
    { role: "user", content: "And these days?" },
  ]);
});

test("the judgement comes back as today, not today or unclear", async () => {
  for (const aboutToday of ["today", "not today", "unclear"]) {
    inPlaceOfOpenAi(() => judgement(aboutToday));

    const { result } = await modelPath().judgeToday({ words: "And now?" });

    expect(result).toEqual({ ended: "judged", aboutToday });
  }
});

test("a judging call that fails, is stopped or is cut short comes back as try again, and is not made again by itself", async () => {
  const answers = {
    failed: () => new Response("overloaded", { status: 503 }),
    stopped: overTheLimit,
    "cut short": () =>
      Response.json({
        id: "resp_made_up",
        object: "response",
        status: "incomplete",
        incomplete_details: { reason: "max_output_tokens" },
        output: [],
      }),
  };
  for (const [because, answer] of Object.entries(answers)) {
    const sent = inPlaceOfOpenAi(answer);

    const { result } = await modelPath().judgeToday({ words: "And now?" });

    expect(result).toEqual({ ended: "try again", because });
    expect(sent).toHaveLength(1);
  }
});

test("a judging call the model refuses leaves the message ordinary, with no web search, for the teaching call to answer", async () => {
  inPlaceOfOpenAi(() => refused("I can't help with that."));

  const { result } = await modelPath().judgeToday({ words: "And now?" });

  expect(result).toEqual({ ended: "judged", aboutToday: "not today" });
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

  const vectors = await modelPath().embedPassages([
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

  const vectors = await modelPath().embedPassages(texts);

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
      modelPath().embedPassages(["Debt is owed."]),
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

  const { result } = await modelPath().teach({ ...question, search });

  expect(result).toEqual({
    ended: "answered",
    reply: "Debt is what the stand owes.",
    citations: [],
  });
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

  await modelPath().teach({ ...question, search });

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

  await modelPath().teach({ ...question, search });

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

  const { result } = await modelPath().teach({ ...question, search });

  expect(result).toEqual({
    ended: "answered",
    reply: "Here is what I can say from the Lesson Plan.",
    citations: [],
  });
  expect(sent.map(({ body }) => body.tool_choice)).toEqual([
    "auto",
    "auto",
    "auto",
    "none",
  ]);
  expect(search).toHaveBeenCalledTimes(3);
});

test("a last pass that still asks for a search, with no words, comes back as try again, not an answer", async () => {
  const sent = inPlaceOfOpenAi(() =>
    searching({
      call: "call_again",
      args: JSON.stringify({ phrase: "debt", reach: "this Topic" }),
    }),
  );
  const search = vi.fn(async () => ({ outcome: "over the limit" as const }));

  const { result } = await modelPath().teach({ ...question, search });

  expect(result).toEqual({ ended: "try again", because: "empty" });
  expect(sent).toHaveLength(4);
});

test("a turn of several passes is one teaching call, recorded with what every pass used, and carries its web searches into the next pass", async () => {
  const webSearch = {
    type: "web_search_call",
    id: "ws_made_up",
    status: "completed",
    action: { type: "search", queries: ["stands borrowing this summer"] },
  };
  const sent = inPlaceOfOpenAi((_, call) =>
    Response.json({
      id: "resp_made_up",
      object: "response",
      status: "completed",
      output:
        call === 1
          ? [
              webSearch,
              {
                type: "function_call",
                id: "fc_debt",
                call_id: "call_debt",
                name: "search_course_material",
                arguments: JSON.stringify({
                  phrase: "debt",
                  reach: "this Topic",
                }),
                status: "completed",
              },
            ]
          : [
              webSearch,
              {
                type: "message",
                id: "msg_made_up",
                role: "assistant",
                status: "completed",
                content: [
                  {
                    type: "output_text",
                    text: "Stands borrow more.",
                    annotations: [],
                  },
                ],
              },
            ],
      usage: { input_tokens: 1000 * call, output_tokens: 100 * call },
    }),
  );

  const { result, used } = await modelPath().teach(today);

  expect(result).toMatchObject({
    ended: "answered",
    reply: "Stands borrow more.",
  });
  expect(sent).toHaveLength(2);
  expect(ofType(sent[1].body.input, "web_search_call")).toHaveLength(1);
  expect(used).toEqual({
    inputTokens: 3000,
    outputTokens: 300,
    webSearches: 2,
  });
});

test("a search phrase goes to Voyage alone, with the setting for search phrases", async () => {
  const sent = inPlaceOfVoyage();

  const { result: vector } = await modelPath().embedSearchPhrase(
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

test("a repair withholds private note text in a Widget and retains the call's usage", async () => {
  const studentNote = "Moving sales helped.";
  const sent = inPlaceOfOpenAi(() =>
    answered('<a2ui-json>{"title":"Moving sales helped"}</a2ui-json>'),
  );
  const { result, used } = await modelPath().teach({
    ...question,
    studentNote,
    repair: { reply: "A draft Widget", reason: "missing frame" },
  });
  expect(sent[0].body.instructions).toContain(studentNote);
  expect(sent[0].body.tool_choice).toBe("none");
  expect(result).toEqual({ ended: "try again", because: "failed" });
  expect(used?.webSearches).toBe(0);
});

test("a search quoting the private note is badly asked and the later pass still withholds the note", async () => {
  const studentNote = "Moving sales helped.";
  const sent = inPlaceOfOpenAi((_, call) =>
    call === 1
      ? searching({
          call: "private",
          args: JSON.stringify({ phrase: studentNote, reach: "this Topic" }),
        })
      : answered("MOVING SALES HELPED"),
  );
  const search = vi.fn(async () => ({ outcome: "badly asked" as const }));
  const { result } = await modelPath().teach({
    ...question,
    studentNote,
    search,
  });
  expect(search).toHaveBeenCalledExactlyOnceWith(undefined);
  expect(sent).toHaveLength(2);
  for (const request of sent)
    expect(request.body.instructions).toContain(studentNote);
  expect(result).toEqual({ ended: "try again", because: "failed" });
});
