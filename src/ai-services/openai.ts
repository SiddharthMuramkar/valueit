import OpenAI from "openai";
import type { StudentDid } from "@/lesson-attempts/exchange";
import type { SavedWidget } from "@/widgets/amounts";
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

function briefing({
  standingRules,
  plan,
  idea,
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

# How your words reach the Student

ValueIt shows the Student your words exactly as you write them, as plain text. A Widget you build goes beside them, in the Widget pane, once all of it has arrived.

# Building a Widget

Build a Widget from the Building blocks below, following its Widget brief. The Student moves its amounts in the browser, without you.

${buildingBlocks.trim()}

# The Widget on screen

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
