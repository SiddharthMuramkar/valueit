// Looking things up in the course material during a Lesson turn: what the
// Chatbot may ask for, how a search comes back, and the limits on a turn.
// The AI services offer the search to the model; the Lesson turn runs it.

import type { Passage } from "@/course-material/passage";

/**
 * How far the Chatbot may ask to look. The app, not the Chatbot, turns a
 * reach into the attempt's own Lesson and Topic.
 */
export const reaches = ["this Lesson", "this Topic"] as const;
export type Reach = (typeof reaches)[number];

/** What the Chatbot asks for: a short finance phrase, and a reach. */
export type SearchAsked = { phrase: string; reach: Reach };

/** The ways a search comes back. Only "found" brings passages. */
export const searchOutcomes = [
  "found",
  "nothing found",
  "unavailable",
  "badly asked",
  "over the limit",
] as const;

export type SearchOutcome =
  | { outcome: "found"; passages: Passage[] }
  | { outcome: Exclude<(typeof searchOutcomes)[number], "found"> };

/**
 * Runs one search the Chatbot asked for, as it asked for it. What it asked is
 * checked here, so it can be anything.
 */
export type Search = (asked: unknown) => Promise<SearchOutcome>;

/** The most searches the Chatbot may ask for in one turn. Any more are over the limit. */
export const searchesPerTurn = 3;

/** The most passes by the model in one turn. On the last, it can only answer. */
export const passesPerTurn = 4;

/** The longest search phrase, in characters: a short finance phrase, not a message. */
export const longestSearchPhrase = 120;

/** How long one search may take, in milliseconds, before it is unavailable. */
export const searchTimeLimit = 10_000;
