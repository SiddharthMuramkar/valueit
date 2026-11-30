import type { AiServices } from "./ai-services";
import {
  type Flaw,
  scriptedWidgets,
  theCartsBalanceSheet,
} from "./scripted-widgets";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, and
 * what the Student did. Opening an idea builds its Widget, where the stand-in
 * has one scripted for the idea's Widget brief.
 *
 * A message that starts "Act out" plays a Widget that fails the Widget check:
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
export const standIn: AiServices = {
  async teach({ idea, conversation, did, repair }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind !== "opened") {
      const script = Object.entries(widgetScripts).find(([acted]) =>
        did.words.startsWith(`Act out ${acted}`),
      )?.[1];
      const words = `${reply}: you said “${did.words}”.`;
      if (!script) return words;

      const call = repair ? callThatBuilt(repair.reply) + 1 : 1;
      const built = script[call - 1];
      if (built === "cut short") {
        throw new Error("The model gave no finished reply (incomplete)");
      }
      const widget = withWidget(
        theCartsBalanceSheet(
          `The cart's balance sheet (call ${call})`,
          built === "whole" ? undefined : built,
        ),
      );
      // A repair sends the Widget alone, as the model is asked to.
      return repair ? widget : `${words}\n${widget}`;
    }

    const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.`;
    const widget = scriptedWidgets[idea.widgetBrief];
    return widget ? `${words}\n${withWidget(widget)}` : words;
  },
};

/** A Widget, written as the model is told to write one beside its words. */
const withWidget = (widget: unknown) =>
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
