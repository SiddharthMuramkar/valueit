import type { AiServices } from "./ai-services";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, and
 * what the Student did.
 */
export const standIn: AiServices = {
  async teach({ idea, conversation, did }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    return did.kind === "opened"
      ? `${reply}: opening idea ${idea.number}, “${idea.title}”.`
      : `${reply}: you said “${did.words}”.`;
  },
};
