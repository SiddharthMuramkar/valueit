import OpenAI from "openai";
import type { Figure, Passage } from "@/course-material/passage";
import type { StudentDid } from "@/lesson-attempts/exchange";
import type { AiServices, TeachingTurn } from "./ai-services";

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

/** The real path: OpenAI's own SDK and the Responses API. */
export const openAi: AiServices = {
  async teach(turn) {
    const response = await client().responses.create({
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
          { role: "assistant", phase: "final_answer", content: reply } as const,
        ]),
        whatTheStudentDid(turn.did),
      ],
    });
    const reply = response.output_text.trim();
    if (response.status !== "completed" || !reply) {
      throw new Error(`The model gave no finished reply (${response.status})`);
    }
    return reply;
  },
};

function briefing({ standingRules, plan, idea, passages }: TeachingTurn) {
  return `${standingRules.trim()}

# The Lesson Plan you are teaching

<lesson-plan>
${plan.trim()}
</lesson-plan>

# Where the Student is

The Student is on idea ${idea.number} of ${idea.of}: ${idea.title}.
${namedPassages(passages)}
# How your words reach the Student

ValueIt shows the Student your reply exactly as you write it, as plain text.`;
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
