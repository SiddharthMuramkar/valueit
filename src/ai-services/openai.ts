import OpenAI from "openai";
import { z } from "zod";
import type { Figure, Passage } from "@/course-material/passage";
import type {
  Citation,
  StudentDid,
  TryAgain,
} from "@/lesson-attempts/exchange";
import type { SavedWidget } from "@/widgets/amounts";
import type {
  AboutToday,
  Call,
  Judged,
  ModelPath,
  Taught,
  TeachingTurn,
  Used,
} from "./ai-services";
import { effort, type ModelJob, model } from "./model-jobs";

function client() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  // A paid call is never made again by itself.
  return new OpenAI({ apiKey, maxRetries: 0 });
}

/** The real path: OpenAI's own SDK and the Responses API. */
export const openAi: ModelPath = {
  judgeToday: ({ words, answering }) =>
    call(
      "judge today",
      {
        instructions: judgingToday,
        input: [
          ...(answering ? [saidByTheChatbot(answering)] : []),
          { role: "user", content: words },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "about_today",
            strict: true,
            schema: {
              type: "object",
              properties: {
                aboutToday: { type: "string", enum: [...aboutToday] },
              },
              required: ["aboutToday"],
              additionalProperties: false,
            },
          },
        },
      },
      judgedBy,
    ),

  teach: (turn) =>
    call(
      "teach",
      {
        instructions: briefing(turn),
        input: [
          ...turn.conversation.flatMap(({ did, reply }) => [
            whatTheStudentDid(did),
            saidByTheChatbot(reply),
          ]),
          whatTheStudentDid(turn.did),
        ],
        // OpenAI's own web search, on the open web with no list of sites,
        // only for a message that asks how an idea applies today.
        ...(turn.aboutToday === "today" && {
          tools: [{ type: "web_search" }],
        }),
      },
      taughtBy,
    ),
};

/** A call that came to nothing, and the Student is offered Try again. */
type CameToNothing = { ended: "try again"; because: TryAgain };

/**
 * Makes one request for a model job, and says how it ended: as `endedBy`
 * reads a finished response, or as a call that came to nothing.
 */
async function call<Result>(
  job: ModelJob,
  request: Omit<
    OpenAI.Responses.ResponseCreateParamsNonStreaming,
    "model" | "reasoning" | "service_tier" | "store"
  >,
  endedBy: (finished: OpenAI.Responses.Response) => Result,
): Promise<Call<Result | CameToNothing>> {
  let response: OpenAI.Responses.Response;
  try {
    response = await client().responses.create({
      ...request,
      model,
      reasoning: { effort: effort[job] },
      // Standard processing: no paid speed lane.
      service_tier: "default",
      // ValueIt's database is the record of the conversation. OpenAI keeps
      // none of it, and hands back its reasoning for use inside the turn.
      store: false,
    });
  } catch (error) {
    return { result: { ended: "try again", because: failure(error) } };
  }
  return {
    result: unfinished(response) ?? endedBy(response),
    used: usedBy(response),
  };
}

/** Why a response that came back unfinished came to nothing. */
function unfinished(response: OpenAI.Responses.Response) {
  if (response.status === "completed") return undefined;
  return {
    ended: "try again",
    because: response.status === "incomplete" ? "cut short" : "failed",
  } satisfies CameToNothing;
}

const aboutToday = ["today", "not today", "unclear"] as const;

/** What the judging job is asked. */
const judgingToday = `You judge one thing about a Student's message in a finance Lesson: does it ask how an idea applies today?

Asking about today means asking about what is happening now: current events, recent figures, or real companies and markets as they are today. The Student may put it in any words.

- "today": the message asks how an idea applies today.
- "not today": it asks about the Lesson's ideas themselves, or about anything else.
- "unclear": it could be read either way, and the answer would differ.

When the Chatbot's last words are given, the message may be answering them.`;

/** How a finished judging call ended. */
function judgedBy(response: OpenAI.Responses.Response): Judged {
  // A message the model will not judge is left ordinary: it is offered no
  // web search, and the teaching call answers it or declines.
  if (refusalIn(response)) return { ended: "judged", aboutToday: "not today" };

  const judged = z
    .object({ aboutToday: z.enum(aboutToday) })
    .safeParse(jsonIn(response.output_text));
  if (!judged.success) return { ended: "try again", because: "failed" };
  return { ended: "judged", aboutToday: judged.data.aboutToday };
}

/** The structured reply the model wrote, or nothing when it is not JSON. */
function jsonIn(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function saidByTheChatbot(words: string) {
  return {
    role: "assistant",
    phase: "final_answer",
    content: words,
  } as const;
}

/**
 * How much the call used, as OpenAI reported it with the response: the tokens,
 * and each call the model made to web search.
 */
function usedBy({ usage, output }: OpenAI.Responses.Response): Used {
  return {
    inputTokens: usage?.input_tokens,
    outputTokens: usage?.output_tokens,
    webSearches: output.filter(({ type }) => type === "web_search_call").length,
  };
}

/**
 * OpenAI's answers that stop ValueIt's requests until someone acts: the
 * spending limit or too many requests, and a key it will not take.
 */
const stops = new Set([401, 403, 429]);

/**
 * Why the call to OpenAI came to nothing. An error that is not about the call
 * is ValueIt's own, and is thrown.
 */
function failure(error: unknown): TryAgain {
  if (!(error instanceof OpenAI.APIError)) throw error;
  console.error("The call to OpenAI failed:", error.message);
  return error.status && stops.has(error.status) ? "stopped" : "failed";
}

/** How the model's finished response ended the turn. */
function taughtBy(response: OpenAI.Responses.Response): Taught {
  const refusal = refusalIn(response);
  if (refusal) return { ended: "declined", reply: refusal, citations: [] };

  const { reply, citations } = answerIn(response);
  if (!reply) return { ended: "try again", because: "empty" };
  return { ended: "answered", reply, citations };
}

/** The model's refusal, or nothing when it did not refuse. */
function refusalIn(response: OpenAI.Responses.Response) {
  return response.output
    .flatMap((item) => (item.type === "message" ? item.content : []))
    .flatMap((part) => (part.type === "refusal" ? [part.refusal] : []))
    .join("\n")
    .trim();
}

/**
 * The model's words, trimmed, and the web pages they cite, each at its place
 * in those words. Only web citations are kept: a file the model cites, course
 * material among them, is never shown as a source.
 */
function answerIn(response: OpenAI.Responses.Response) {
  let text = "";
  const cited: Citation[] = [];
  for (const item of response.output) {
    if (item.type !== "message") continue;
    for (const part of item.content) {
      if (part.type !== "output_text") continue;
      for (const annotation of part.annotations) {
        if (annotation.type !== "url_citation") continue;
        if (!isWebPage(annotation.url)) continue;
        cited.push({
          start: text.length + inJavaScript(part.text, annotation.start_index),
          end: text.length + inJavaScript(part.text, annotation.end_index),
          title: annotation.title,
          address: annotation.url,
        });
      }
      text += part.text;
    }
  }

  const reply = text.trim();
  const trimmed = text.length - text.trimStart().length;
  const within = (place: number) =>
    Math.min(Math.max(place - trimmed, 0), reply.length);
  const citations = cited
    .map((citation) => ({
      ...citation,
      start: within(citation.start),
      end: within(citation.end),
    }))
    .filter(({ start, end }) => start <= end)
    .sort((one, other) => one.start - other.start);
  return { reply, citations };
}

/**
 * OpenAI counts a place in the text in characters, and JavaScript in UTF-16
 * units, so a character such as an emoji counts once there and twice here.
 */
function inJavaScript(text: string, characters: number) {
  return Array.from(text).slice(0, characters).join("").length;
}

/** Whether an address is a web page, which is all a Student can be shown. */
function isWebPage(address: string) {
  try {
    const { protocol } = new URL(address);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function briefing({
  standingRules,
  plan,
  idea,
  passages,
  buildingBlocks,
  onScreen,
  aboutToday,
}: TeachingTurn) {
  return `${standingRules.trim()}

# The Lesson Plan you are teaching

<lesson-plan>
${plan.trim()}
</lesson-plan>

# Where the Student is

The Student is on idea ${idea.number} of ${idea.of}: ${idea.title}. Its Widget brief is ${idea.widgetBrief}.
${namedPassages(passages)}
# How your words reach the Student

ValueIt shows the Student your words exactly as you write them, as plain text. A Widget you build goes beside them, in the Widget pane, once all of it has arrived.

# Building a Widget

Build a Widget from the Building blocks below, following its Widget brief. The Student moves its amounts in the browser, without you.

${buildingBlocks.trim()}

# The Widget on screen

${describeWidgetsOnScreen(onScreen)}${aboutToday ? onToday[aboutToday] : ""}`;
}

/** Each Widget on screen as it was built, and the amounts on it now. */
function describeWidgetsOnScreen(onScreen: SavedWidget[]) {
  if (onScreen.length === 0) return "No Widget is on screen yet.";
  return onScreen
    .map(
      ({
        surfaceId,
        messages,
        amounts,
      }) => `Widget ${surfaceId} was built with these A2UI messages:

${JSON.stringify(messages)}

The amounts on it now, as the Student has left them: ${JSON.stringify(amounts)}`,
    )
    .join("\n\n");
}

/** The idea's named passages, in the Plan's order, or nothing when it names none. */
function namedPassages(passages: Passage[]) {
  if (passages.length === 0) return "";
  const written = passages.map((passage) =>
    [
      `<passage reference="${passage.reference}">`,
      `From ${whereFrom(passage)}.`,
      passage.text.trim(),
      ...(passage.figures ?? []).map(figure),
      "</passage>",
    ].join("\n"),
  );
  return `
# Damodaran's passages for this idea

The Lesson Plan names these passages of Damodaran's material for this idea, in its order. Teach from them in your own words, where they help. Never show a passage to the Student as a source: do not cite it, link to it or name the file it comes from.

${written.join("\n\n")}
`;
}

function whereFrom({ class: className, session, place }: Passage) {
  const at =
    "from" in place
      ? `${place.from}–${place.to}`
      : "page" in place
        ? `page ${place.page}`
        : `sheet ${place.sheet}`;
  return `${className}, ${session}, ${at}`;
}

function figure({ label, value, unit, cell }: Figure) {
  return `- ${label}: ${value}${unit ? ` ${unit}` : ""}${cell ? ` (cell ${cell})` : ""}`;
}

/** What the teaching call is told about a typed message, as it was judged. */
const onToday: Record<AboutToday, string> = {
  today: `

# The web

The Student asks how an idea applies today. You may search the web for this answer. Cite each claim you take from the web: ValueIt shows each citation as a link beside the claim it supports.`,
  "not today": "",
  unclear: `

# Before you answer

It is unclear whether the Student asks how an idea applies today, or about the idea itself. Ask the Student which they meant, and answer once they say.`,
};

/** A typed message is the Student's own words. Anything else they did, ValueIt reports. */
function whatTheStudentDid(did: StudentDid): OpenAI.Responses.EasyInputMessage {
  switch (did.kind) {
    case "opened":
      return {
        role: "developer",
        content:
          "The Student has opened the Lesson. Speak first: open the Lesson and its first idea.",
      };
    case "said":
      return { role: "user", content: did.words };
  }
}
