import type { Citation, TryAgain } from "@/lesson-attempts/exchange";
import type { AboutToday, Call, ModelPath, Taught } from "./ai-services";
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
 *
 * A message that starts "Act out" plays one way a turn can end:
 *
 * - "Act out a refusal": the model declines.
 * - "Act out a failed connection", "a cut-short reply", "an empty reply" or
 *   "a stop by OpenAI": the call comes to nothing the first time the turn is
 *   taken, and is answered when it is tried again, as after a passing fault.
 *
 * The judging job finds that a message asks about today when it says "today",
 * and that it is unclear when it starts "Act out an unclear question". A turn
 * offered the web always searches it, and answers with two made-up web pages,
 * each cited beside its claim.
 */
export const standIn: ModelPath = {
  async judgeToday({ words }) {
    return {
      result: { ended: "judged", aboutToday: judged(words) },
      used: { inputTokens: 200, outputTokens: 20, webSearches: 0 },
    };
  },

  async teach({ idea, conversation, onScreen, did, aboutToday }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind === "opened") {
      const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.`;
      const widget = scriptedWidgets[idea.widgetBrief];
      // Written as the model is told to write a Widget beside its words.
      return answered({
        ended: "answered",
        reply: widget
          ? `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`
          : words,
        citations: [],
      });
    }
    if (did.words.startsWith("Act out a refusal")) {
      return answered({
        ended: "declined",
        reply: `${reply}: the stand-in declines to answer “${did.words}”.`,
        citations: [],
      });
    }
    if (aboutToday === "today") {
      // It searched the web once, and cites two pages.
      return answered(
        fromTheWeb(`${reply}: from the web, on “${did.words}”.`),
        1,
      );
    }
    if (aboutToday === "unclear") {
      return answered({
        ended: "answered",
        reply: `${reply}: do you mean how “${did.words}” applies today, or the idea in this Lesson?`,
        citations: [],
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
    return answered({
      ended: "answered",
      reply: `${reply}: you said “${did.words}”.${amountsGiven(onScreen)}${changesAskedFor(did.words, onScreen)}`,
      citations: [],
    });
  },
};

function judged(words: string): AboutToday {
  if (words.startsWith("Act out an unclear question")) return "unclear";
  return /\btoday\b/i.test(words) ? "today" : "not today";
}

/** The made-up web pages the stand-in cites, each with the claim it supports. */
const madeUpPages = [
  {
    claim: "Lemonade stands sold more this summer",
    title: "Made-up News",
    address: "https://news.example.test/lemonade",
  },
  {
    claim: "Coffee carts paid down their loans",
    title: "Made-up Ledger",
    address: "https://ledger.example.test/coffee-carts",
  },
];

/**
 * An answer from the web, written as OpenAI writes one: each citation sits
 * right after its claim, as a link the model wrote in brackets.
 */
function fromTheWeb(opening: string): Taught {
  let reply = opening;
  const citations: Citation[] = [];
  for (const { claim, title, address } of madeUpPages) {
    reply += ` ${claim} `;
    const cited = `([${new URL(address).hostname}](${address}))`;
    citations.push({
      start: reply.length,
      end: reply.length + cited.length,
      title,
      address,
    });
    reply += `${cited}.`;
  }
  return { ended: "answered", reply, citations };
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
function answered(result: Taught, webSearches = 0): Call<Taught> {
  return {
    result,
    used: { inputTokens: 1200, outputTokens: 300, webSearches },
  };
}
