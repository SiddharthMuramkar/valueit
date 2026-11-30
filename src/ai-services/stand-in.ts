import type { AiServices } from "./ai-services";
import { amountsGiven, changesAskedFor } from "./scripted-changes";
import {
  builtUnlessOnScreen,
  pickExplained,
  stuckHelped,
  withWidget,
} from "./scripted-picks";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, what
 * the Student did, and the amounts on the Widget on screen. Opening an idea
 * builds its Widget, where the stand-in has one scripted for the idea's Widget
 * brief and it is not on screen already. A typed message can ask it to change
 * the Widget on screen, as `scripted-changes.ts` lists. A pick and I'm stuck
 * get the replies in `scripted-picks.ts`.
 */
export const standIn: AiServices = {
  async teach(turn) {
    // Browser tests can tag a request to count actual invocations, including
    // calls made during server rendering. Only a random test marker is recorded.
    const callLog = process.env.VALUEIT_E2E_AI_CALL_LOG;
    if (callLog) {
      const { headers } = await import("next/headers");
      const marker = (await headers()).get("x-valueit-test-call");
      if (marker && /^[a-f0-9-]{36}$/.test(marker)) {
        const { appendFile } = await import("node:fs/promises");
        await appendFile(callLog, `${marker}\n`);
      }
    }
    const { idea, conversation, onScreen, did } = turn;
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind === "picked") return pickExplained(reply, did, turn);
    if (did.kind === "stuck") return stuckHelped(reply, turn);
    if (did.kind !== "opened") {
      return `${reply}: you said “${did.words}”.${amountsGiven(onScreen)}${changesAskedFor(did.words, onScreen)}`;
    }

    const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.`;
    return withWidget(words, builtUnlessOnScreen(idea.widgetBrief, onScreen));
  },
};
