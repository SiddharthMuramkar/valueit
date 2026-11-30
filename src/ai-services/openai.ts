import OpenAI from "openai";
import type { Picked, StudentDid } from "@/lesson-attempts/exchange";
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
        ...turn.conversation.flatMap(({ idea, did, reply }) => [
          whatTheStudentDid(did, idea),
          { role: "assistant", phase: "final_answer", content: reply } as const,
        ]),
        whatTheStudentDid(turn.did, turn.idea.number, turn.testIntuition),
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
  testIntuition,
  buildingBlocks,
  onScreen,
  did,
}: TeachingTurn) {
  return `${standingRules.trim()}

# The Lesson Plan you are teaching

<lesson-plan>
${plan.trim()}
</lesson-plan>

# Where the Student is

The Student is on idea ${idea.number} of ${idea.of}: ${idea.title}. Its Widget brief is ${idea.widgetBrief}.

${whereTheTestIntuitionStands(testIntuition, did)}

# How your words reach the Student

ValueIt shows the Student your words exactly as you write them, as plain text. A Widget you build goes beside them, in the Widget pane, once all of it has arrived.

# Building a Widget

Build a Widget from the Building blocks below, following its Widget brief. The Student moves its amounts in the browser, without you.

${buildingBlocks.trim()}

# The Widget on screen

${widgetsOnScreen(onScreen)}`;
}

/** Each Widget on screen as it was built, and the amounts on it now. */
function widgetsOnScreen(onScreen: SavedWidget[]) {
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

/**
 * The idea's Test intuition, as code holds it: ValueIt shows it and marks each
 * pick, and the Chatbot is told where it stands, the pick it answers included.
 */
function whereTheTestIntuitionStands(
  testIntuition: TeachingTurn["testIntuition"],
  did: StudentDid,
) {
  if (!testIntuition) {
    return "This idea has no Test intuition. Once you have opened it, the Student can press Go on when they are ready to move on.";
  }
  const { asked } = testIntuition;
  const picks = [
    ...testIntuition.picks,
    ...(did.kind === "picked" &&
    !did.replacedQuestions?.includes(did.testIntuition)
      ? [did]
      : []),
  ];
  if (picks.some(({ right }) => right)) {
    return `The Student has picked the right answer to Test intuition ${asked.number}. They can press Go on when they are ready to move on.`;
  }
  const wrong = picks.map(({ answer }) => answer);
  return `Once you have opened this idea, ValueIt shows Test intuition ${asked.number} beneath the Widget: the Plan's question and its four answers, for the Student to pick from. Do not write the question or its answers out yourself. ${
    wrong.length > 0
      ? `So far the Student has picked ${wrong.join(", then ")}, each wrong.`
      : "The Student has not picked an answer yet."
  } Until they pick the right one, hint, and never give the answer.`;
}

/**
 * A typed message is the Student's own words. Anything else they did, ValueIt
 * reports. On the turn that answers a pick, the report carries what the Plan
 * gives for that answer, to explain it with.
 */
function whatTheStudentDid(
  did: StudentDid,
  idea: number,
  testIntuition?: TeachingTurn["testIntuition"],
): OpenAI.Responses.EasyInputMessage {
  switch (did.kind) {
    case "opened":
      return {
        role: "developer",
        content:
          idea === 1
            ? "The Student has opened the Lesson. Speak first: open the Lesson and its first idea."
            : `The Student has pressed Go on. Speak first: open idea ${idea}.`,
      };
    case "said":
      return { role: "user", content: did.words };
    case "picked":
      return { role: "developer", content: aPick(did, testIntuition) };
    case "stuck":
      return {
        role: "developer",
        content:
          "The Student has pressed I'm stuck. Help them on, without their having to say what they are stuck on.",
      };
  }
}

function aPick(did: Picked, testIntuition: TeachingTurn["testIntuition"]) {
  if (did.replacedQuestions?.includes(did.testIntuition)) {
    return `The Student picked "${did.text}" on the earlier Plan. A correction replaced that question. Help them continue on the corrected idea.`;
  }
  const verdict = did.right ? "right" : "wrong";
  const picked = `The Student picked answer ${did.answer} to Test intuition ${did.testIntuition}: "${did.text}" ValueIt has marked it ${verdict}.`;
  const answer =
    testIntuition?.asked.number === did.testIntuition
      ? testIntuition.asked.answers.find(({ letter }) => letter === did.answer)
      : undefined;
  if (!answer) return picked;
  const mistake = answer.mistake
    ? ` The mistake it comes from: ${answer.mistake}`
    : "";
  return `${picked} Say why it is ${verdict}, using what the Plan gives for this answer under "What shows why": ${answer.showsWhy.text}${mistake}`;
}
