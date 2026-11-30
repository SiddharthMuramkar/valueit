import type { WidgetMessages } from "@/widgets/building-blocks";
import type { AiServices } from "./ai-services";
import { scriptedPointing, scriptedWidgets } from "./scripted-widgets";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, and
 * what the Student did. Opening an idea builds its Widget, where the stand-in
 * has one scripted for the idea's Widget brief. A message that starts "Show me
 * W6" builds the Widget scripted for that brief, as when a Student asks to be
 * shown one.
 */
export const standIn: AiServices = {
  async teach({ idea, conversation, did }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind !== "opened") {
      const asked = /^Show me (W\d+)\b/.exec(did.words)?.[1];
      return beside(
        `${reply}: you said “${did.words}”.`,
        asked ? scriptedWidgets[asked] : undefined,
      );
    }

    const pointing = scriptedPointing[idea.widgetBrief];
    const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.${pointing ? ` ${pointing}` : ""}`;
    return beside(words, scriptedWidgets[idea.widgetBrief]);
  },
};

/** Words with any Widget beside them, written as the model is told to. */
function beside(words: string, widget?: WidgetMessages) {
  return widget
    ? `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`
    : words;
}
