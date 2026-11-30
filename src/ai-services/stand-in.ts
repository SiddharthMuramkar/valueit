import type { Citation, TryAgain } from "@/lesson-attempts/exchange";
import type { AboutToday, Call, ModelPath, Taught } from "./ai-services";
import { passageSetting, searchPhraseSetting } from "./embedding-settings";
import { amountsGiven, changesAskedFor } from "./scripted-changes";
import {
  builtUnlessOnScreen,
  pickExplained,
  stuckHelped,
  withWidget,
} from "./scripted-picks";
import { type Flaw, theCartsBalanceSheet } from "./scripted-widgets";
import type { Search } from "./searching";
import { madeUpVector } from "./stand-in-vectors";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, what
 * the Student did, and the amounts on the Widget on screen. Opening an idea
 * builds the Widget for its Widget brief: the hand-written one for a brief of
 * Accounting 101 Lesson 1's, chosen by the brief's id and title, and for any
 * other brief one built from it, as `scripted-from-plan.ts` builds it. A typed
 * message can ask it to change the Widget on screen, as `scripted-changes.ts`
 * lists.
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
 *
 * A message can have the stand-in search the course material, and its reply
 * says how the search came back:
 *
 * - "Search this Lesson for <phrase>" or "Search this Topic for <phrase>"
 *   asks for one search. Any other reach, such as "Search Lesson 2 for
 *   <phrase>", is asked for as written.
 * - "Search four times for <phrase>" asks for four searches of this Lesson.
 * - A phrase that starts "an outage" finds Voyage down.
 */
export const standIn: ModelPath = {
  async writeStudentNote({ previousTeachingNote, conversation }) {
    if (
      conversation.some(
        ({ did }) =>
          did.kind === "said" && did.words === "Act out a failed note job",
      )
    ) {
      throw new Error("Scripted failure writing the Student's note");
    }
    return {
      result: previousTeachingNote
        ? "The Student now links the earlier explanation to the new worked example."
        : "The Student found the figures hard to connect. Working through the example helped.",
      used: { inputTokens: 500, outputTokens: 30, webSearches: 0 },
    };
  },
  async judgeToday({ words }) {
    return {
      result: { ended: "judged", aboutToday: judged(words) },
      used: { inputTokens: 200, outputTokens: 20, webSearches: 0 },
    };
  },

  async teach(teachingTurn) {
    const { idea, conversation, onScreen, did, aboutToday, search, repair } =
      teachingTurn;
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind === "picked") {
      return answered({
        ended: "answered",
        citations: [],
        reply: pickExplained(reply, did, teachingTurn),
      });
    }
    if (did.kind === "stuck") {
      return answered({
        ended: "answered",
        citations: [],
        reply: stuckHelped(reply, teachingTurn),
      });
    }
    if (did.kind === "opened") {
      const { widget, pointing, said } = builtUnlessOnScreen(
        idea.widgetBrief,
        teachingTurn,
      );
      const remembered =
        teachingTurn.studentNote && idea.number === 1
          ? " Let's work through another example."
          : "";
      const words = `${reply}: opening idea ${idea.number}, “${idea.title}”.${pointing ? ` ${pointing}` : ""}${said}${remembered}`;
      return answered({
        ended: "answered",
        citations: [],
        reply: withWidget(words, widget),
      });
    }
    if (did.kind === "widget") {
      return answered({
        ended: "answered",
        citations: [],
        reply: `${reply}: you pressed “${did.label}” on ${did.widget}.${amountsGiven(onScreen)}`,
      });
    }
    const brief = /^Show me (W\d+)\b/.exec(did.words)?.[1];
    if (brief) {
      const { widget, said } = builtUnlessOnScreen(brief, teachingTurn);
      return answered({
        ended: "answered",
        citations: [],
        reply: withWidget(`${reply}: you said “${did.words}”.${said}`, widget),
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
        citations: [],
        reply: `${reply}: Here is another balance sheet.\n${writtenOut(widget)}`,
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
    const searched = await searchesIn(did.words, search);
    if (searched) {
      return answered({
        ended: "answered",
        reply: `${reply}: ${searched}`,
        citations: [],
      });
    }
    const words = `${reply}: you said “${did.words}”.${amountsGiven(onScreen)}`;
    const script = Object.entries(widgetScripts).find(([acted]) =>
      did.words.startsWith(`Act out ${acted}`),
    )?.[1];
    if (!script) {
      return answered({
        ended: "answered",
        citations: [],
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
      citations: [],
      reply: repair ? widget : `${words}\n${widget}`,
    });
  },

  /** Made-up vectors in place of Voyage's: the same text always gets the same one. */
  async embedPassages(texts) {
    return texts.map((text) => madeUpVector(text, passageSetting));
  },

  async embedSearchPhrase(phrase) {
    if (phrase.startsWith("an outage")) {
      throw new Error("Voyage is down, as the stand-in was asked to act out");
    }
    return {
      result: madeUpVector(phrase, searchPhraseSetting),
      used: { inputTokens: 10, outputTokens: 0, webSearches: 0 },
    };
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

/**
 * Asks for the searches a message names, and says how they came back. It
 * claims to have found something only when a search came back found.
 */
async function searchesIn(words: string, search: Search) {
  const four = /^Search four times for (.+)$/s.exec(words);
  if (four) {
    const [, phrase] = four;
    const outcomes: string[] = [];
    for (let asked = 0; asked < 4; asked += 1) {
      outcomes.push((await search({ phrase, reach: "this Lesson" })).outcome);
    }
    return `four searches for “${phrase}” came back ${outcomes.join(", ")}.`;
  }
  const one = /^Search (.+?) for (.+)$/s.exec(words);
  if (!one) return undefined;
  const [, reach, phrase] = one;
  const searched = await search({ phrase, reach });
  return searched.outcome === "found"
    ? `the search of ${reach} for “${phrase}” found ${searched.passages.length} passages to teach from.`
    : `the search of ${reach} for “${phrase}” came back ${searched.outcome}, so this answer keeps to the Lesson Plan.`;
}
