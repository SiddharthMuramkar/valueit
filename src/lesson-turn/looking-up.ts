// Looking things up in the course material during a Lesson turn. The Chatbot
// asks for a search with a short finance phrase and a reach; the app, not the
// Chatbot, turns the reach into the attempt's own Lesson and Topic. Each
// search is written to the turn's own record, however it comes back.

import { z } from "zod";
import type { AiServices } from "@/ai-services/ai-services";
import {
  longestSearchPhrase,
  type Reach,
  reaches,
  type Search,
  type SearchOutcome,
  searchesPerTurn,
  searchTimeLimit,
} from "@/ai-services/searching";
import { searchMaterial } from "@/course-material/search";
import { database } from "@/db/database";
import { materialSearches } from "@/db/schema";
import type { Attempt } from "@/lesson-attempts/lesson-attempts";

/**
 * What the Chatbot may ask: a phrase and a reach, and nothing else. A Lesson
 * or Topic of its own choosing is not something it can ask for.
 */
const wellAsked = z
  .object({
    phrase: z.string().trim().min(1).max(longestSearchPhrase),
    reach: z.enum(reaches),
  })
  .strict();

/** Where a search ran, when it did: the reach asked for, and what the app made of it. */
type Searched = { reach: Reach; topic: string; lesson: number | null };

/**
 * The search for one turn of an attempt: each search the Chatbot asks for
 * runs on the attempt's own Topic and, for "this Lesson", its own Lesson.
 * Searches beyond the turn's limit are over the limit, and run nowhere.
 */
export function searchesFor(
  attempt: Pick<Attempt, "id" | "topic" | "lesson" | "conversation">,
  embedSearchPhrase: AiServices["embedSearchPhrase"],
): Search {
  const place = attempt.conversation.length + 1;
  let asked = 0;
  return async (askedFor) => {
    asked += 1;
    const number = asked;
    const started = performance.now();
    const { outcome, searched } =
      number > searchesPerTurn
        ? { outcome: { outcome: "over the limit" } as const }
        : await search(attempt, askedFor, embedSearchPhrase);
    await database()
      .insert(materialSearches)
      .values({
        attemptId: attempt.id,
        place,
        number,
        outcome: outcome.outcome,
        reach: searched?.reach,
        topic: searched?.topic,
        lesson: searched?.lesson,
        found:
          outcome.outcome === "found"
            ? outcome.passages.map(({ reference }) => reference)
            : [],
        took: Math.round(performance.now() - started),
      });
    return outcome;
  };
}

async function search(
  attempt: Pick<Attempt, "topic" | "lesson">,
  askedFor: unknown,
  embedSearchPhrase: AiServices["embedSearchPhrase"],
): Promise<{ outcome: SearchOutcome; searched?: Searched }> {
  const reading = wellAsked.safeParse(askedFor);
  if (!reading.success) return { outcome: { outcome: "badly asked" } };
  const { phrase, reach } = reading.data;
  const searched = {
    reach,
    topic: attempt.topic,
    lesson: reach === "this Lesson" ? attempt.lesson : null,
  };
  try {
    const passages = await withinTimeLimit(async (signal) =>
      searchMaterial({
        topic: searched.topic,
        lesson: searched.lesson,
        vector: await embedSearchPhrase(phrase, signal),
      }),
    );
    return {
      outcome:
        passages.length > 0
          ? { outcome: "found", passages }
          : { outcome: "nothing found" },
      searched,
    };
  } catch (error) {
    // Voyage or the search is down or slow. The turn goes on without it.
    console.error(
      "A search of the course material failed:",
      error instanceof Error ? error.message : error,
    );
    return { outcome: { outcome: "unavailable" }, searched };
  }
}

/** Runs some work, and gives it up once it takes longer than a search may. */
async function withinTimeLimit<Result>(
  work: (signal: AbortSignal) => Promise<Result>,
): Promise<Result> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const reason = new Error(
        `The search took longer than ${searchTimeLimit} ms`,
      );
      stop.abort(reason);
      reject(reason);
    }, searchTimeLimit);
  });
  try {
    return await Promise.race([work(stop.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}
