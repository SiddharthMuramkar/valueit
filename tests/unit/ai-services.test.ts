import { afterEach, expect, test, vi } from "vitest";
import { modelPath, type TeachingTurn } from "@/ai-services/ai-services";
import { effort } from "@/ai-services/model-jobs";

const opening: TeachingTurn = {
  standingRules: "Speak first.",
  plan: "# Made-up Topic, Lesson 1: A lemonade stand",
  idea: {
    number: 1,
    of: 1,
    title: "What the stand earns",
    widgetBrief: "W1",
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
  expect(instructions).toContain("Its Widget brief is W1.");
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

  expect(sent[0].body.tools).toEqual([{ type: "web_search" }]);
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

    expect(sent[0].body).not.toHaveProperty("tools");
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
