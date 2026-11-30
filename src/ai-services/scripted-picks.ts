import {
  type Picked,
  pickedOnEarlierQuestion,
} from "@/lesson-attempts/exchange";
import type { WidgetMessages } from "@/widgets/building-blocks";
import type { TeachingTurn } from "./ai-services";
import { scriptedWidgets } from "./scripted-widgets";

// What the scripted stand-in says to a Test intuition pick and to I'm stuck.
// Like every scripted reply, each says what the stand-in was told.

/**
 * The stand-in's explanation of a pick: whether ValueIt marked it right or
 * wrong, and what the Plan gives for that answer under "What shows why". It
 * builds the first Widget brief named there, where it has one scripted and
 * that Widget is not already on screen.
 */
export function pickExplained(
  reply: string,
  did: Picked,
  { testIntuition, onScreen }: TeachingTurn,
) {
  if (pickedOnEarlierQuestion(did)) {
    return `${reply}: that pick was on the earlier question. Let’s continue with the corrected idea.`;
  }
  const answer = testIntuition?.asked.answers.find(
    ({ letter }) => letter === did.answer,
  );
  const words = `${reply}: you picked ${did.answer}, “${did.text}”, which is ${did.right ? "right" : "wrong"}. The Plan shows why with ${answer?.showsWhy.text ?? "nothing"}`;
  const [brief] = answer?.showsWhy.widgetBriefs ?? [];
  return withWidget(
    words,
    brief === undefined ? undefined : builtUnlessOnScreen(brief, onScreen),
  );
}

/**
 * The stand-in's help when the Student presses I'm stuck. Before the right
 * pick it hints at the Test intuition, and never gives the answer.
 */
export function stuckHelped(
  reply: string,
  { idea, testIntuition }: TeachingTurn,
) {
  if (testIntuition && !testIntuition.picks.some(({ right }) => right)) {
    return `${reply}: a hint for Test intuition ${testIntuition.asked.number}, which never gives its answer.`;
  }
  return `${reply}: help with idea ${idea.number}, “${idea.title}”, for a Student who is stuck.`;
}

/**
 * The Widget the stand-in has scripted for a Widget brief, unless that Widget
 * is on screen already: it is not built twice.
 */
export function builtUnlessOnScreen(
  brief: string,
  onScreen: TeachingTurn["onScreen"],
): WidgetMessages | undefined {
  const widget = scriptedWidgets[brief];
  const surfaceId = widget?.flatMap((message) =>
    "createSurface" in message ? [message.createSurface.surfaceId] : [],
  )[0];
  return onScreen.some((shown) => shown.surfaceId === surfaceId)
    ? undefined
    : widget;
}

/** Words with a Widget beside them, written as the model is told to write it. */
export function withWidget(words: string, widget?: WidgetMessages) {
  return widget
    ? `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`
    : words;
}
