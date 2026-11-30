import type { AiServices } from "./ai-services";
import { scriptedPointing, scriptedWidgets } from "./scripted-widgets";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, and
 * what the Student did. Opening an idea builds its Widget, where the stand-in
 * has one scripted for the idea's Widget brief.
 */
export const standIn: AiServices = {
  async teach({ idea, conversation, did }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind !== "opened") return `${reply}: you said “${did.words}”.`;

    const pointing = scriptedPointing[idea.widgetBrief];
    const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.${pointing ? ` ${pointing}` : ""}`;
    const widget = scriptedWidgets[idea.widgetBrief];
    // Written as the model is told to write a Widget beside its words.
    return widget
      ? `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`
      : words;
  },
};
