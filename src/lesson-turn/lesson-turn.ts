// The Lesson turn. Everything that calls the Chatbot comes through here: the
// server puts together what the model needs, asks for the reply, and saves the
// exchange once the turn has ended.

import type { Person } from "@/access/access";
import { aiServices } from "@/ai-services/ai-services";
import type { Exchange, StudentDid } from "@/lesson-attempts/exchange";
import {
  attemptAt,
  hasOpenedIdea,
  saveExchange,
} from "@/lesson-attempts/lesson-attempts";
import { type AmountsOnScreen, amountsOf } from "@/widgets/amounts";
import { saveAmountsLeft, widgetsOnScreen } from "@/widgets/saved-widgets";
import { describeBuildingBlocks, readReply } from "@/widgets/widget-reply";
import { standingRules } from "./standing-rules";

/**
 * Takes one turn of the Student's attempt at a Lesson, and returns the saved
 * exchange with the Widget the reply built. `amounts` are the amounts the
 * Student has left on the Widgets on screen, which the Chatbot is given.
 * Returns nothing when what the Student did cannot start a turn now: the
 * Chatbot opens an idea once and speaks first, and two turns at once cannot
 * both end.
 */
export async function takeTurn(
  student: Person,
  lesson: number,
  did: StudentDid,
  amounts: AmountsOnScreen = {},
): Promise<Exchange | undefined> {
  const attempt = await attemptAt(student, lesson);
  if ((did.kind === "opened") === hasOpenedIdea(attempt)) return undefined;

  // The amounts the Student left are theirs, whatever the turn comes to.
  await saveAmountsLeft(attempt.id, attempt.widgets, amounts);
  const widgets = widgetsOnScreen(attempt.widgets, amounts);
  const reply = await aiServices().teach({
    standingRules: standingRules(),
    plan: attempt.planAsWritten,
    idea: {
      number: attempt.idea.number,
      of: attempt.plan.ideas.length,
      title: attempt.idea.title,
      widgetBrief: attempt.idea.widgetBrief,
    },
    buildingBlocks: describeBuildingBlocks(),
    onScreen: widgets,
    conversation: attempt.conversation,
    did,
  });
  // Read whole before anything is saved: a turn whose Widget cannot be shown
  // has not ended.
  const { words, built, amountsSet } = readReply(reply, widgets);
  const exchange = await saveExchange(attempt, {
    did,
    reply: words,
    amountsSet,
    replyAsWritten: reply,
    given: amountsOf(widgets),
    built,
  });
  return exchange && { ...exchange, ...(built[0] && { widget: built[0] }) };
}
