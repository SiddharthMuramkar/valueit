import type { AiServices } from "./ai-services";
import { passageSetting, searchPhraseSetting } from "./embedding-settings";
import type { Search } from "./searching";
import { madeUpVector } from "./stand-in-vectors";

/**
 * The scripted stand-in for the AI services. Nothing leaves the app, so a test
 * costs nothing, and the same turn gets the same reply every time. Each reply
 * says what the stand-in was given: how far the conversation has come, and
 * what the Student did.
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
export const standIn: AiServices = {
  async teach({ idea, conversation, did, search }) {
    const reply = `Scripted reply ${conversation.length + 1}`;
    if (did.kind === "opened") {
      return `${reply}: opening idea ${idea.number}, “${idea.title}”.`;
    }
    const searched = await searchesIn(did.words, search);
    return searched
      ? `${reply}: ${searched}`
      : `${reply}: you said “${did.words}”.`;
  },

  /** Made-up vectors in place of Voyage's: the same text always gets the same one. */
  async embedPassages(texts) {
    return texts.map((text) => madeUpVector(text, passageSetting));
  },

  async embedSearchPhrase(phrase) {
    if (phrase.startsWith("an outage")) {
      throw new Error("Voyage is down, as the stand-in was asked to act out");
    }
    return madeUpVector(phrase, searchPhraseSetting);
  },
};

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
