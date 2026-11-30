import {
  type Picked,
  pickedOnEarlierQuestion,
} from "@/lesson-attempts/exchange";
import type { WidgetMessages } from "@/widgets/building-blocks";
import type { TeachingTurn } from "./ai-services";
import { briefIn, widgetFromBrief } from "./scripted-from-plan";
import { handWrittenFor, scriptedPointing } from "./scripted-widgets";

// What the scripted stand-in says to a Test intuition pick and to I'm stuck,
// and the Widget it builds for a Widget brief. Like every scripted reply, each
// says what the stand-in was told.

/**
 * The stand-in's explanation of a pick: whether ValueIt marked it right or
 * wrong, and what the Plan gives for that answer under "What shows why". It
 * builds the first Widget brief named there, unless that Widget is already on
 * screen.
 */
export function pickExplained(reply: string, did: Picked, turn: TeachingTurn) {
  if (pickedOnEarlierQuestion(did)) {
    return `${reply}: that pick was on the earlier question. Let’s continue with the corrected idea.`;
  }
  const answer = turn.testIntuition?.asked.answers.find(
    ({ letter }) => letter === did.answer,
  );
  const words = `${reply}: you picked ${did.answer}, “${did.text}”, which is ${did.right ? "right" : "wrong"}. The Plan shows why with ${answer?.showsWhy.text ?? "nothing"}`;
  const [brief] = answer?.showsWhy.widgetBriefs ?? [];
  if (brief === undefined) return words;
  const { widget, said } = builtUnlessOnScreen(brief, turn);
  return withWidget(`${words}${said}`, widget);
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
 * What the stand-in builds for one of the turn's Plan's Widget briefs, unless
 * that Widget is on screen already: it is not built twice. A brief of Lesson
 * 1's gets its hand-written Widget, chosen by its id and title together; any
 * other brief gets the Widget built from its Plan. Beside it come the words
 * pointing at one of its amounts, and what the stand-in says of it: what the
 * Widget pane had no room for, or that the brief cannot be built as written.
 */
export function builtUnlessOnScreen(
  briefId: string,
  { plan, onScreen }: Pick<TeachingTurn, "plan" | "onScreen">,
): { widget?: WidgetMessages; pointing?: string; said: string } {
  const brief = briefIn(plan, briefId);
  if (!brief) return { said: "" };
  const handWritten = handWrittenFor(brief);
  const built = handWritten ? undefined : widgetFromBrief(brief);
  if (built && !built.ok) {
    return {
      said: ` ${brief.id} · ${brief.title} cannot be built as written: ${built.problem}`,
    };
  }
  const widget = handWritten ?? built?.messages;
  // Words point at the first figure shown, where its name has no bracket to
  // end the pointer early.
  const [first] = (built?.shows ?? []).filter((name) => !/[[\]()]/.test(name));
  const pointing = handWritten
    ? scriptedPointing[brief.id]
    : first && `Watch [${first}](amount:${first}) as the amounts move.`;
  const onScreenAlready = onScreen.some(
    (shown) => shown.surfaceId === surfaceOf(widget),
  );
  if (onScreenAlready) return { pointing, said: "" };
  const leftOff = built?.leftOff ?? [];
  return {
    widget,
    pointing,
    said:
      leftOff.length > 0
        ? ` It leaves off ${listed(leftOff)}: the Widget pane has no room for them.`
        : "",
  };
}

/** The surface a Widget is built on. */
const surfaceOf = (widget?: WidgetMessages) =>
  widget?.flatMap((message) =>
    "createSurface" in message ? [message.createSurface.surfaceId] : [],
  )[0];

const listed = (names: string[]) =>
  new Intl.ListFormat("en-GB", { type: "conjunction" }).format(names);

/** Words with a Widget beside them, written as the model is told to write it. */
export function withWidget(words: string, widget?: WidgetMessages) {
  return widget
    ? `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`
    : words;
}
