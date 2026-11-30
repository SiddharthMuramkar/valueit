import type { TryAgain } from "@/lesson-attempts/exchange";
import type { Call, ModelPath, Taught } from "./ai-services";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, and
 * what the Student did.
 *
 * A message that starts "Act out" plays one way a turn can end:
 *
 * - "Act out a refusal": the model declines.
 * - "Act out a failed connection", "a cut-short reply", "an empty reply" or
 *   "a stop by OpenAI": the call comes to nothing the first time the turn is
 *   taken, and is answered when it is tried again, as after a passing fault.
 */
export const standIn: ModelPath = {
  async teach({ idea, conversation, did }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind === "opened") {
      return answered({
        ended: "answered",
        reply: `${reply}: opening idea ${idea.number}, “${idea.title}”.`,
      });
    }
    if (did.words.startsWith("Act out a refusal")) {
      return answered({
        ended: "declined",
        reply: `${reply}: the stand-in declines to answer “${did.words}”.`,
      });
    }
    const turn = `${conversation.length}: ${did.words}`;
    const fault = Object.entries(faults).find(([acted]) =>
      did.words.startsWith(`Act out ${acted}`),
    );
    if (fault && !actedOut.has(turn)) {
      actedOut.add(turn);
      return fault[1];
    }
    return answered({
      ended: "answered",
      reply: `${reply}: you said “${did.words}”.`,
    });
  },
};

const tryAgain = (because: TryAgain) =>
  ({ ended: "try again", because }) as const;

/** The calls that come to nothing, by what the message asks to act out. */
const faults: Record<string, Call<Taught>> = {
  // No reply comes back to say what was used.
  "a failed connection": { result: tryAgain("failed") },
  "a stop by OpenAI": { result: tryAgain("stopped") },
  // A reply comes back, unfinished or empty, and was paid for.
  "a cut-short reply": answered(tryAgain("cut short")),
  "an empty reply": answered(tryAgain("empty")),
};

/** The turns that have come to nothing once, and are answered from now on. */
const actedOut = new Set<string>();

/** A reply came back, and says how much it used. */
function answered(result: Taught): Call<Taught> {
  return { result, used: { inputTokens: 1200, outputTokens: 300 } };
}
