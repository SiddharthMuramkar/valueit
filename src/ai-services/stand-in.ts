import type { TryAgain } from "@/lesson-attempts/exchange";
import type { Call, ModelPath, Taught } from "./ai-services";
import { amountsGiven, changesAskedFor } from "./scripted-changes";
import {
  builtUnlessOnScreen,
  pickExplained,
  stuckHelped,
  withWidget,
} from "./scripted-picks";
import {
  type Flaw,
  scriptedPointing,
  theCartsBalanceSheet,
} from "./scripted-widgets";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, what
 * the Student did, and the amounts on the Widget on screen. Opening an idea
 * builds its Widget, where the stand-in has one scripted for the idea's Widget
 * brief and it is not on screen already. A typed message can ask it to change
 * the Widget on screen, as `scripted-changes.ts` lists. A pick and I'm stuck
 * get the replies in `scripted-picks.ts`.
 *
 * A message that starts "Act out" plays one way a turn can end:
 *
 * - "Act out a refusal": the model declines.
 * - "Act out a failed connection", "a cut-short reply", "an empty reply" or
 *   "a stop by OpenAI": the call comes to nothing the first time the turn is
 *   taken, and is answered when it is tried again, as after a passing fault.
 *
 * Or it plays a new Widget that fails the Widget check:
 *
 * - "Act out a Widget that fails its check once": the repair is whole.
 * - "Act out a Widget that fails its check twice": the repair fails too. A
 *   second repair would be whole, so a test can see that none is asked for.
 * - "Act out a Widget whose repair is cut short": the repair call does not
 *   finish.
 *
 * Each of these Widgets is titled with the call that built it: "(call 2)" is
 * the first repair.
 */
export const standIn: ModelPath = {
  async teach(teachingTurn) {
    const { idea, conversation, onScreen, did, repair } = teachingTurn;
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind === "picked") {
      return answered({
        ended: "answered",
        reply: pickExplained(reply, did, teachingTurn),
      });
    }
    if (did.kind === "stuck") {
      return answered({
        ended: "answered",
        reply: stuckHelped(reply, teachingTurn),
      });
    }
    if (did.kind === "opened") {
      const pointing = scriptedPointing[idea.widgetBrief];
      const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.${pointing ? ` ${pointing}` : ""}`;
      const widget = builtUnlessOnScreen(idea.widgetBrief, onScreen);
      return answered({
        ended: "answered",
        reply: withWidget(words, widget),
      });
    }
    if (did.kind === "widget") {
      return answered({
        ended: "answered",
        reply: `${reply}: you pressed “${did.label}” on ${did.widget}.${amountsGiven(onScreen)}`,
      });
    }
    const brief = /^Show me (W\d+)\b/.exec(did.words)?.[1];
    if (brief) {
      return answered({
        ended: "answered",
        reply: withWidget(
          `${reply}: you said “${did.words}”.`,
          builtUnlessOnScreen(brief, onScreen),
        ),
      });
    }
    if (did.words.startsWith("Show me another balance sheet")) {
      const widget = theCartsBalanceSheet(
        "Another balance sheet",
        undefined,
        `extra-${conversation.length + 1}`,
      );
      return answered({
        ended: "answered",
        reply: `${reply}: Here is another balance sheet.\n${writtenOut(widget)}`,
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

    const words = `${reply}: you said “${did.words}”.${amountsGiven(onScreen)}`;
    const script = Object.entries(widgetScripts).find(([acted]) =>
      did.words.startsWith(`Act out ${acted}`),
    )?.[1];
    if (!script) {
      return answered({
        ended: "answered",
        reply: `${words}${changesAskedFor(did.words, onScreen)}`,
      });
    }

    const call = repair ? callThatBuilt(repair.reply) + 1 : 1;
    const built = script[call - 1];
    if (built === "cut short") return answered(tryAgain("cut short"));
    const widget = writtenOut(
      theCartsBalanceSheet(
        `The cart's balance sheet (call ${call})`,
        built === "whole" ? undefined : built,
        // A new surface: A2UI builds none under the name of one on screen.
        `W2-${conversation.length + 1}`,
      ),
    );
    // A repair sends the Widget alone, as the model is asked to.
    return answered({
      ended: "answered",
      reply: repair ? widget : `${words}\n${widget}`,
    });
  },
};

/** A Widget, written as the model is told to write one beside its words. */
const writtenOut = (widget: unknown) =>
  `<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** What each call of a turn builds, by what the Student's message acts out. */
const widgetScripts: Record<string, (Flaw | "whole" | "cut short")[]> = {
  "a Widget that fails its check once": ["cash stored as an input", "whole"],
  "a Widget that fails its check twice": [
    "cash stored as an input",
    "loan outside its range",
    "whole",
  ],
  "a Widget whose repair is cut short": [
    "cash stored as an input",
    "cut short",
  ],
};

/** Which call of the turn built a scripted Widget, read from its title. */
function callThatBuilt(reply: string) {
  return Number(/\(call (\d+)\)/.exec(reply)?.[1] ?? 0);
}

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
