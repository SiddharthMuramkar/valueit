// The Lesson turn. Everything that calls the Chatbot comes through here: the
// server puts together what the model needs, asks for the reply, and saves the
// exchange once the turn has ended.

import type { Person } from "@/access/access";
import { aiServices, type TeachingTurn } from "@/ai-services/ai-services";
import type { Exchange, StudentDid } from "@/lesson-attempts/exchange";
import {
  attemptAt,
  hasOpenedIdea,
  saveExchange,
} from "@/lesson-attempts/lesson-attempts";
import { checkReply, describeBuildingBlocks } from "@/widgets/widget-reply";
import { standingRules } from "./standing-rules";

/**
 * Takes one turn of the Student's attempt at a Lesson, and returns the saved
 * exchange with the Widget the reply built, once it has passed the Widget
 * check. Returns nothing when what the Student did cannot start a turn now:
 * the Chatbot opens an idea once and speaks first, and two turns at once
 * cannot both end.
 */
export async function takeTurn(
  student: Person,
  lesson: number,
  did: StudentDid,
): Promise<Exchange | undefined> {
  const attempt = await attemptAt(student, lesson);
  if ((did.kind === "opened") === hasOpenedIdea(attempt)) return undefined;

  const turn: TeachingTurn = {
    standingRules: standingRules(),
    plan: attempt.planAsWritten,
    idea: {
      number: attempt.idea.number,
      of: attempt.plan.ideas.length,
      title: attempt.idea.title,
      widgetBrief: attempt.idea.widgetBrief,
    },
    buildingBlocks: describeBuildingBlocks(),
    conversation: attempt.conversation,
    did,
  };
  const reply = await aiServices().teach(turn);
  // Checked whole before anything is saved or shown.
  const { words, widget } = await withCheckedWidget(turn, reply);
  const exchange = await saveExchange(attempt, did, words);
  return exchange && { ...exchange, ...(widget && { widget }) };
}

/**
 * The reply's words, and its Widget once that has passed the Widget check. A
 * Widget that fails goes back to the model once, with the reason. If it fails
 * again, or the repair comes to nothing, the Chatbot answers in words alone and
 * the Widget already on screen stays.
 */
async function withCheckedWidget(turn: TeachingTurn, reply: string) {
  const checked = checkReply(reply);
  if (!checked.failed) return checked;
  console.warn("A Widget failed its check:", checked.failed);

  // One more call to the model, a call of its own, and never a third.
  const repaired = await aiServices()
    .teach({ ...turn, repair: { reply, reason: checked.failed } })
    .catch((error: unknown) => {
      console.error("The Widget's repair came to nothing:", error);
      return undefined;
    });
  const rechecked = repaired === undefined ? undefined : checkReply(repaired);
  if (rechecked?.failed) {
    console.warn("A repaired Widget failed its check:", rechecked.failed);
  }
  return { words: checked.words, widget: rechecked?.widget };
}
