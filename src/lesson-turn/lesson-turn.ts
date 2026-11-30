// The Lesson turn. Everything that calls the Chatbot comes through here: the
// server puts together what the model needs, asks for the reply, and saves the
// exchange once the turn has ended.

import type { Person } from "@/access/access";
import { type AboutToday, aiServicesFor } from "@/ai-services/ai-services";
import type {
  Exchange,
  StudentDid,
  TryAgain,
} from "@/lesson-attempts/exchange";
import {
  attemptAt,
  hasOpenedIdea,
  saveExchange,
} from "@/lesson-attempts/lesson-attempts";
import { passagesForIdea } from "@/lesson-plans/published-plans";
import { type AmountsOnScreen, amountsOf } from "@/widgets/amounts";
import { saveAmountsLeft, widgetsOnScreen } from "@/widgets/saved-widgets";
import { describeBuildingBlocks, readReply } from "@/widgets/widget-reply";
import { searchesFor } from "./looking-up";
import { standingRules } from "./standing-rules";

/**
 * How a turn came out: it ended, answered or declined, and was saved, and the
 * saved exchange carries the Widget the reply built; or it came to nothing,
 * and the Student is offered Try again.
 */
export type TurnOutcome = { saved: Exchange } | { tryAgain: TryAgain };

/**
 * Takes one turn of the Student's attempt at a Lesson. `amounts` are the
 * amounts the Student has left on the Widgets on screen, which the Chatbot is
 * given. Returns nothing when what the Student did cannot start a turn now:
 * the Chatbot opens an idea once and speaks first, and two turns at once
 * cannot both end.
 *
 * Only a turn that has ended is saved. A turn that comes to nothing leaves the
 * conversation as it was, so trying again carries on from the last saved turn.
 *
 * Web search is offered only on a typed message that asks how an idea applies
 * today. The judging job decides that first. Nothing else the Student does is
 * judged or offered the web.
 */
export async function takeTurn(
  student: Person,
  lesson: number,
  did: StudentDid,
  amounts: AmountsOnScreen = {},
): Promise<TurnOutcome | undefined> {
  const attempt = await attemptAt(student, lesson);
  if ((did.kind === "opened") === hasOpenedIdea(attempt)) return undefined;

  // The amounts the Student left are theirs, whatever the turn comes to.
  await saveAmountsLeft(attempt.id, attempt.widgets, amounts);
  const widgets = widgetsOnScreen(attempt.widgets, amounts);
  const aiServices = aiServicesFor(student);
  let aboutToday: AboutToday | undefined;
  if (did.kind === "said") {
    const judged = await aiServices.judgeToday({
      words: did.words,
      answering: attempt.conversation.at(-1)?.reply,
    });
    if (judged.ended === "try again") return { tryAgain: judged.because };
    aboutToday = judged.aboutToday;
  }

  const taught = await aiServices.teach({
    standingRules: standingRules(),
    plan: attempt.planAsWritten,
    idea: {
      number: attempt.idea.number,
      of: attempt.plan.ideas.length,
      title: attempt.idea.title,
      widgetBrief: attempt.idea.widgetBrief,
    },
    passages: await passagesForIdea(attempt, attempt.idea.number),
    buildingBlocks: describeBuildingBlocks(),
    onScreen: widgets,
    conversation: attempt.conversation,
    did,
    aboutToday,
    search: searchesFor(attempt),
  });
  if (taught.ended === "try again") return { tryAgain: taught.because };

  // Read whole before anything is saved: a turn whose Widget cannot be shown
  // has not ended.
  const { words, citations, built, amountsSet } = readReply(
    taught.reply,
    widgets,
    taught.citations,
  );
  const saved = await saveExchange(attempt, {
    did,
    ended: taught.ended,
    reply: words,
    citations,
    amountsSet,
    replyAsWritten: taught.reply,
    given: amountsOf(widgets),
    built,
  });
  return (
    saved && { saved: { ...saved, ...(built[0] && { widget: built[0] }) } }
  );
}
