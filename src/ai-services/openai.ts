import OpenAI from "openai";
import type { Figure, Passage } from "@/course-material/passage";
import type { StudentDid, TryAgain } from "@/lesson-attempts/exchange";
import type { SavedWidget } from "@/widgets/amounts";
import type { ModelPath, Taught, TeachingTurn, Used } from "./ai-services";
import { effort, model } from "./model-jobs";

function client() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  // A paid call is never made again by itself.
  return new OpenAI({ apiKey, maxRetries: 0 });
}

/** The real path: OpenAI's own SDK and the Responses API. */
export const openAi: ModelPath = {
  async teach(turn) {
    let response: OpenAI.Responses.Response;
    try {
      response = await client().responses.create({
        model,
        reasoning: { effort: effort.teach },
        // Standard processing: no paid speed lane.
        service_tier: "default",
        // ValueIt's database is the record of the conversation. OpenAI keeps
        // none of it, and hands back its reasoning for use inside the turn.
        store: false,
        instructions: briefing(turn),
        input: [
          ...turn.conversation.flatMap(({ did, reply }) => [
            whatTheStudentDid(did),
            {
              role: "assistant",
              phase: "final_answer",
              content: reply,
            } as const,
          ]),
          whatTheStudentDid(turn.did),
          ...(turn.repair ? repairOf(turn.repair) : []),
        ],
      });
    } catch (error) {
      return { result: { ended: "try again", because: failure(error) } };
    }
    return { result: taughtBy(response), used: usedBy(response) };
  },
};

/** How much the call used, as OpenAI reported it with the response. */
function usedBy({ usage }: OpenAI.Responses.Response): Used | undefined {
  return (
    usage && {
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
    }
  );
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

/** How the model's response ended the turn. */
function taughtBy(response: OpenAI.Responses.Response): Taught {
  if (response.status === "incomplete") {
    return { ended: "try again", because: "cut short" };
  }
  if (response.status !== "completed") {
    return { ended: "try again", because: "failed" };
  }
  const refusal = response.output
    .flatMap((item) => (item.type === "message" ? item.content : []))
    .flatMap((part) => (part.type === "refusal" ? [part.refusal] : []))
    .join("\n")
    .trim();
  if (refusal) return { ended: "declined", reply: refusal };

  const reply = response.output_text.trim();
  if (!reply) return { ended: "try again", because: "empty" };
  return { ended: "answered", reply };
}

function briefing({
  standingRules,
  plan,
  idea,
  passages,
  buildingBlocks,
  onScreen,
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

# Widget tabs (the selected tab comes first)

Prefer the selected tab when the Student asks about this Widget.

${describeWidgetsOnScreen(onScreen)}`;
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

/** The reply whose Widget failed the Widget check, and the ask to send it again. */
function repairOf({
  reply,
  reason,
}: NonNullable<TeachingTurn["repair"]>): OpenAI.Responses.ResponseInput {
  return [
    { role: "assistant", phase: "final_answer", content: reply },
    {
      role: "developer",
      content: `ValueIt did not show the Widget in your reply. It failed the Widget check:

${reason}

Send the Widget again, fixed, in one <a2ui-json> block, keeping the intended tab and operation. Your words stand as you wrote them, so send no words.`,
    },
  ];
}

/** A typed message is the Student's own words. Anything else they did, ValueIt reports. */
function whatTheStudentDid(did: StudentDid): OpenAI.Responses.EasyInputMessage {
  switch (did.kind) {
    case "opened":
      return {
        role: "developer",
        content:
          "The Student has opened the Lesson. Speak first: open the Lesson and its first idea.",
      };
    case "widget":
      return {
        role: "user",
        content: `I pressed “${did.label}” on Widget ${did.widget}.`,
      };
    case "said":
      return { role: "user", content: did.words };
  }
}
