// The Lesson turn. Everything that calls the Chatbot comes through here: the
// server puts together what the model needs, asks for the reply, and saves the
// exchange once the turn has ended.

import type { Person } from "@/access/access";
import {
  type AboutToday,
  type AiServices,
  aiServicesFor,
  type TeachingTurn,
} from "@/ai-services/ai-services";
import {
  type Citation,
  type Exchange,
  picksOn,
  type TryAgain,
  type TurnAsked,
} from "@/lesson-attempts/exchange";
import {
  asRecorded,
  attemptAt,
  hasOpenedIdea,
  saveExchange,
  testIntuitionOn,
} from "@/lesson-attempts/lesson-attempts";
import {
  passagesForIdea,
  readPlan,
  replacedQuestions,
} from "@/lesson-plans/published-plans";
import { noteForLesson } from "@/student-notes/student-notes";
import {
  type AmountsOnScreen,
  amountsOf,
  hasChatbotControl,
} from "@/widgets/amounts";
import { saveAmountsLeft, widgetsOnScreen } from "@/widgets/saved-widgets";
import {
  checkReply,
  describeBuildingBlocks,
  type ReadReply,
} from "@/widgets/widget-reply";
import { searchesFor } from "./looking-up";
import { standingRules } from "./standing-rules";

/**
 * How a turn came out: it ended, answered or declined, and was saved, and the
 * saved exchange carries the Widget the reply built once it has passed the
 * Widget check; or it came to nothing, and the Student is offered Try again.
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
 */
export async function takeTurn(
  student: Person,
  topic: string,
  lesson: number,
  asked: TurnAsked,
  amounts: AmountsOnScreen = {},
  expectedNumber?: string | null,
  activeWidget?: string,
): Promise<TurnOutcome | undefined> {
  const attempt = await attemptAt(student, topic, lesson);
  if (expectedNumber && String(attempt.number) !== expectedNumber)
    return undefined;
  // Code marks a pick right or wrong. The Chatbot is told, and explains it.
  const did = asRecorded(attempt, asked);
  if (!did || (did.kind === "opened") === hasOpenedIdea(attempt)) {
    return undefined;
  }
  // The amounts the Student left are theirs, whatever the turn comes to.

  const widgets = widgetsOnScreen(
    attempt.widgets,
    amounts,
    attempt.finished ? activeWidget : undefined,
  ).sort(
    (a, b) =>
      Number(b.surfaceId === activeWidget) -
      Number(a.surfaceId === activeWidget),
  );
  if (did.kind === "widget") {
    const source = widgets.find((w) => w.surfaceId === did.widget);
    if (!source || !hasChatbotControl(source.messages, did.label))
      return undefined;
  }
  await saveAmountsLeft(attempt.id, widgets, amounts);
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

  const correction = attempt.corrections.at(-1);
  const adopting = !!correction && !attempt.finished;
  const plan = correction ? readPlan(correction.markdown) : attempt.plan;
  const replaced = correction ? replacedQuestions(attempt.plan, plan) : [];
  const recorded =
    adopting && replaced.length ? { ...did, replacedQuestions: replaced } : did;
  const previousIdea =
    plan.ideas[Math.min(attempt.idea.number, plan.ideas.length) - 1];
  const earlierQuestion =
    adopting &&
    plan.ideas.find(
      (idea) =>
        idea.number < previousIdea.number &&
        idea.testIntuition !== undefined &&
        (replaced.includes(idea.testIntuition) ||
          !picksOn(idea.testIntuition, attempt.conversation).some(
            (pick) => pick.right,
          )),
    );
  const resumeAt = earlierQuestion || previousIdea;
  // Explain a pick against the question that was on screen, even if the
  // Student now needs to revisit an earlier question before finishing.
  const idea = did.kind === "picked" ? previousIdea : resumeAt;
  const testIntuition = testIntuitionOn({ ...attempt, plan, idea });
  if (testIntuition && replaced.includes(testIntuition.asked.number))
    testIntuition.picks = [];
  const materialVersionId = correction
    ? correction.materialVersionId
    : attempt.materialVersionId;
  const turn: TeachingTurn = {
    standingRules: standingRules(),
    studentNote: await noteForLesson(student, attempt.startedAt),
    plan: correction?.markdown ?? attempt.planAsWritten,
    idea: {
      number: idea.number,
      of: plan.ideas.length,
      title: idea.title,
      widgetBrief: idea.widgetBrief,
    },
    testIntuition,
    finished: attempt.finished,
    passages: await passagesForIdea({ plan, materialVersionId }, idea.number),
    buildingBlocks: describeBuildingBlocks(plan),
    onScreen: widgets,
    conversation: attempt.conversation,
    did: recorded,
    aboutToday,
    search: searchesFor(attempt, aiServices.embedSearchPhrase),
  };
  const taught = await aiServices.teach(turn);
  if (taught.ended === "try again") return { tryAgain: taught.because };

  // Checked whole before anything is saved or shown. A refusal is saved as
  // the model wrote it.
  const {
    words,
    citations,
    built: checked,
    amountsSet,
  } = taught.ended === "answered"
    ? await withCheckedWidget(aiServices, turn, taught.reply, taught.citations)
    : { words: taught.reply, citations: [], built: [], amountsSet: [] };
  const built = checked.map((widget) => ({
    ...widget,
    builtForYou:
      widgets.find((w) => w.surfaceId === widget.surfaceId)?.builtForYou ??
      (did.kind === "said" || did.kind === "widget" || did.kind === "stuck"),
  }));
  const correctionText = adopting
    ? attempt.corrections.map(({ sentence }) => sentence).join("\n\n")
    : "";
  const prefix =
    correctionText && taught.ended === "answered"
      ? `${correctionText}\n\n`
      : "";
  const saved = await saveExchange(attempt, {
    did:
      correctionText && taught.ended === "declined"
        ? { ...recorded, correctionBeforeRefusal: correctionText }
        : recorded,
    idea: idea.number,
    correctedIdea: adopting ? resumeAt.number : undefined,
    ended: taught.ended,
    reply: prefix + words,
    citations: prefix
      ? citations.map(({ start, end, ...source }) => ({
          ...source,
          start: start + prefix.length,
          end: end + prefix.length,
        }))
      : citations,
    amountsSet,
    replyAsWritten: taught.reply,
    given: amountsOf(widgets),
    built,
  });
  if (!saved) return undefined;
  const [widget, ...otherWidgetsChanged] = built;
  return {
    saved: {
      ...saved,
      ...(adopting && { planChanged: true }),
      ...(widget && { widget }),
      ...(otherWidgetsChanged.length && { otherWidgetsChanged }),
    },
  };
}

/**
 * The reply's words, with the Widget it built and the amounts it set once they
 * have passed the Widget check. A Widget that fails goes back to the model
 * once, with the reason. If it fails again, or the repair does not end
 * answered, the Chatbot answers in words alone and the Widget already on
 * screen stays.
 */
async function withCheckedWidget(
  aiServices: AiServices,
  turn: TeachingTurn,
  reply: string,
  citations: Citation[],
): Promise<ReadReply> {
  const checked = checkReply(reply, turn.onScreen, citations);
  if (checked.failed === undefined) return checked;
  console.warn("A Widget failed its check:", checked.failed);

  // One more call to the model, a call of its own, and never a third.
  const repaired = await aiServices.teach({
    ...turn,
    repair: { reply, reason: checked.failed },
  });
  const rechecked =
    repaired.ended === "answered"
      ? checkReply(repaired.reply, turn.onScreen)
      : undefined;
  if (!rechecked) {
    console.warn("The Widget's repair came to nothing:", repaired);
  } else if (rechecked.failed) {
    console.warn("A repaired Widget failed its check:", rechecked.failed);
  }
  return {
    words: checked.words,
    citations: checked.citations,
    built: rechecked?.built ?? [],
    amountsSet: rechecked?.amountsSet ?? [],
  };
}
