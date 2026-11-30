import OpenAI from "openai";
import type { Figure, Passage } from "@/course-material/passage";
import type { StudentDid } from "@/lesson-attempts/exchange";
import type { AiServices, TeachingTurn } from "./ai-services";
import {
  passesPerTurn,
  reaches,
  type SearchOutcome,
  searchesPerTurn,
} from "./searching";

/** The one model every model job uses. No other is ever substituted. */
const model = "gpt-6.2-sol";

/** How hard the model thinks, set by name for each model job. */
const effort = { teach: "xhigh" } as const;

function client() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  // A paid call is never made again by itself.
  return new OpenAI({ apiKey, maxRetries: 0 });
}

/** The real path to the model: OpenAI's own SDK and the Responses API. */
export const openAi: Pick<AiServices, "teach"> = {
  async teach(turn) {
    const response = await finalResponse(turn);
    const reply = response.output_text.trim();
    if (response.status !== "completed" || !reply) {
      throw new Error(`The model gave no finished reply (${response.status})`);
    }
    return reply;
  },
};

/**
 * The model's final response in a turn, which may take several passes. A
 * pass that ends in searches is followed by another, which carries the pass's
 * reasoning and calls, and how each search came back. On the last pass the
 * turn allows, the model can only answer.
 */
async function finalResponse(
  turn: TeachingTurn,
): Promise<OpenAI.Responses.Response> {
  const input: OpenAI.Responses.ResponseInputItem[] = [
    ...turn.conversation.flatMap(({ did, reply }) => [
      whatTheStudentDid(did),
      { role: "assistant", phase: "final_answer", content: reply } as const,
    ]),
    whatTheStudentDid(turn.did),
  ];
  for (let pass = 1; ; pass += 1) {
    const last = pass === passesPerTurn;
    const response = await client().responses.create({
      model,
      reasoning: { effort: effort.teach },
      // Standard processing: no paid speed lane.
      service_tier: "default",
      // ValueIt's database is the record of the conversation. OpenAI keeps
      // none of it, and hands back its reasoning, sealed, for the turn's next
      // pass.
      store: false,
      include: ["reasoning.encrypted_content"],
      instructions: briefing(turn),
      tools: [searchTool],
      tool_choice: last ? "none" : "auto",
      input,
    });
    const asked = response.output.filter(
      (item) => item.type === "function_call",
    );
    if (last || response.status !== "completed" || asked.length === 0) {
      return response;
    }
    input.push(
      ...response.output.filter(
        (item) =>
          item.type === "reasoning" ||
          item.type === "function_call" ||
          item.type === "message",
      ),
    );
    for (const call of asked) {
      const outcome = await turn.search(searchAsked(call));
      input.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: toldOf(outcome),
      });
    }
  }
}

/** The search the Chatbot may ask for, as the model is offered it. */
const searchTool: OpenAI.Responses.FunctionTool = {
  type: "function",
  name: "search_course_material",
  description:
    "Search Damodaran's course material for passages on a finance idea, within this Lesson or this Topic.",
  strict: true,
  parameters: {
    type: "object",
    properties: {
      phrase: {
        type: "string",
        description: 'A short finance phrase, such as "operating income".',
      },
      reach: { type: "string", enum: reaches },
    },
    required: ["phrase", "reach"],
    additionalProperties: false,
  },
};

/**
 * What the model asked the search for: its arguments, or nothing when it
 * called another tool or wrote arguments that are not JSON.
 */
function searchAsked(call: OpenAI.Responses.ResponseFunctionToolCall): unknown {
  if (call.name !== searchTool.name) return undefined;
  try {
    return JSON.parse(call.arguments);
  } catch {
    return undefined;
  }
}

/** How a search came back, as the model is told it. */
function toldOf(searched: SearchOutcome) {
  if (searched.outcome !== "found") {
    return `${searched.outcome}. Keep teaching from the Lesson Plan, and do not say a search found anything.`;
  }
  return `found: ${searched.passages.length} passages.

${searched.passages.map(written).join("\n\n")}`;
}

function briefing({ standingRules, plan, idea, passages }: TeachingTurn) {
  return `${standingRules.trim()}

# The Lesson Plan you are teaching

<lesson-plan>
${plan.trim()}
</lesson-plan>

# Where the Student is

The Student is on idea ${idea.number} of ${idea.of}: ${idea.title}.
${namedPassages(passages)}
# Looking further in Damodaran's material

When a question goes beyond the passages ValueIt gives you, you may search the rest of Damodaran's material with ${searchTool.name}. Give it a short finance phrase, such as "operating income", and a reach: "this Lesson" or "this Topic". ValueIt searches this Lesson or this Topic, never another. Write the phrase in finance words alone, never with the Student's name, details or message. You may search up to ${searchesPerTurn} times in a turn.

A search comes back found, nothing found, unavailable, badly asked or over the limit. Only found brings passages: teach from them as from the passages above, and never show one as a source. On anything but found, keep teaching from the Lesson Plan, and never say a search found something.

# How your words reach the Student

ValueIt shows the Student your reply exactly as you write it, as plain text.`;
}

/** The idea's named passages, in the Plan's order, or nothing when it names none. */
function namedPassages(passages: Passage[]) {
  if (passages.length === 0) return "";
  return `
# Damodaran's passages for this idea

The Lesson Plan names these passages of Damodaran's material for this idea, in its order. Teach from them in your own words, where they help. Never show a passage to the Student as a source: do not cite it, link to it or name the file it comes from.

${passages.map(written).join("\n\n")}
`;
}

/** A passage, as the model is given it to teach from. */
function written(passage: Passage) {
  return [
    `<passage reference="${passage.reference}">`,
    `From ${whereFrom(passage)}.`,
    passage.text.trim(),
    ...(passage.figures ?? []).map(figure),
    "</passage>",
  ].join("\n");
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
