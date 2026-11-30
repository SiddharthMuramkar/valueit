import type { AiServices } from "./ai-services";
import { amountsGiven, changesAskedFor } from "./scripted-changes";
import { scriptedWidgets } from "./scripted-widgets";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, what
 * the Student did, and the amounts on the Widget on screen. Opening an idea
 * builds its Widget, where the stand-in has one scripted for the idea's Widget
 * brief. A typed message can ask it to change the Widget on screen, as
 * `scripted-changes.ts` lists.
 */
export const standIn: AiServices = {
  async teach({ idea, conversation, onScreen, did }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind !== "opened") {
      return `${reply}: you said “${did.words}”.${amountsGiven(onScreen)}${changesAskedFor(did.words, onScreen)}`;
    }

    const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.`;
    const widget = scriptedWidgets[idea.widgetBrief];
    // Written as the model is told to write a Widget beside its words.
    return widget
      ? `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`
      : words;
  },
};
