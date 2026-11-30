// The Lesson turn. Everything that calls the Chatbot comes through here: the
// server puts together what the model needs, asks for the reply, and saves the
// exchange once the turn has ended.

import type { Person } from "@/access/access";
import { aiServices } from "@/ai-services/ai-services";
import type { Exchange, TurnAsked } from "@/lesson-attempts/exchange";
import {
  asRecorded,
  attemptAt,
  hasOpenedIdea,
  saveExchange,
  testIntuitionOn,
} from "@/lesson-attempts/lesson-attempts";
import { readPlan, replacedQuestions } from "@/lesson-plans/published-plans";
import { type AmountsOnScreen, amountsOf } from "@/widgets/amounts";
import { onScreen, saveAmountsLeft } from "@/widgets/saved-widgets";
import { describeBuildingBlocks, readReply } from "@/widgets/widget-reply";
import { standingRules } from "./standing-rules";

/**
 * Takes one turn of the Student's attempt at a Lesson, and returns the saved
 * exchange with the Widget the reply built. `amounts` are the amounts the
 * Student has left on the Widgets on screen, which the Chatbot is given.
 * Returns nothing when what the Student did cannot start a turn now: the
 * Chatbot opens an idea once and speaks first, a pick needs a Test intuition
 * still to get right, and two turns at once cannot both end.
 */
export async function takeTurn(
  student: Person,
  lesson: number,
  asked: TurnAsked,
  amounts: AmountsOnScreen = {},
): Promise<Exchange | undefined> {
  const attempt = await attemptAt(student, lesson);
  // The amounts the Student left are theirs, whatever the turn comes to.
  await saveAmountsLeft(attempt.id, attempt.widgets, amounts);
  // Code marks a pick right or wrong. The Chatbot is told, and explains it.
  const did = asRecorded(attempt, asked);
  if (!did || (did.kind === "opened") === hasOpenedIdea(attempt)) {
    return undefined;
  }
  const correction = !attempt.finished && attempt.corrections.at(-1);
  const plan = correction ? readPlan(correction.markdown) : attempt.plan;
  const idea = plan.ideas[Math.min(attempt.idea.number, plan.ideas.length) - 1];
  const replaced = correction ? replacedQuestions(attempt.plan, plan) : [];
  const recorded = replaced.length
    ? { ...did, replacedQuestions: replaced }
    : did;
  const testIntuition = testIntuitionOn({ ...attempt, plan, idea });
  if (testIntuition && replaced.includes(testIntuition.asked.number))
    testIntuition.picks = [];
  const widgets = onScreen(attempt.widgets, amounts);
  const reply = await aiServices().teach({
    standingRules: standingRules(),
    plan: correction ? correction.markdown : attempt.planAsWritten,
    idea: {
      number: idea.number,
      of: plan.ideas.length,
      title: idea.title,
      widgetBrief: idea.widgetBrief,
    },
    testIntuition,
    buildingBlocks: describeBuildingBlocks(),
    onScreen: widgets,
    conversation: attempt.conversation,
    did: recorded,
  });
  // Read whole before anything is saved: a turn whose Widget cannot be shown
  // has not ended.
  const { words, built, amountsSet } = readReply(reply, widgets);
  const exchange = await saveExchange(attempt, {
    did: recorded,
    reply: correction
      ? [...attempt.corrections.map(({ sentence }) => sentence), words].join(
          "\n\n",
        )
      : words,
    correctedIdea: correction ? idea.number : undefined,
    amountsSet,
    replyAsWritten: reply,
    given: amountsOf(widgets),
    built,
  });
  return (
    exchange && {
      ...exchange,
      ...(correction && { planChanged: true }),
      ...(built[0] && { widget: built[0] }),
    }
  );
}
