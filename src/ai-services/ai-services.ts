import type { Passage } from "@/course-material/passage";
import type { Exchange, StudentDid } from "@/lesson-attempts/exchange";
import { openAi } from "./openai";
import type { Search } from "./searching";
import { standIn } from "./stand-in";
import { voyage } from "./voyage";

/**
 * The AI services boundary: the single place that talks to OpenAI and to
 * Voyage. Everything else asks through `aiServices()`, one function for each
 * model job.
 */
export type AiServices = {
  /** Teaches one turn: the Chatbot's reply to what the Student did. */
  teach(turn: TeachingTurn): Promise<string>;
  /**
   * Embeds passages' text at import, with the setting for stored passages:
   * one vector for each text, in order. Only the text is sent.
   */
  embedPassages(texts: string[]): Promise<number[][]>;
  /**
   * Embeds the phrase the Chatbot asked to search for, with the setting for
   * search phrases. Only the phrase is sent. Stops when `signal` aborts.
   */
  embedSearchPhrase(phrase: string, signal: AbortSignal): Promise<number[]>;
};

/** What the server puts together for the model on a Lesson turn. */
export type TeachingTurn = {
  standingRules: string;
  /** The attempt's Lesson Plan, as written. */
  plan: string;
  /** The idea the Student is on. */
  idea: { number: number; of: number; title: string };
  /**
   * The passages of Damodaran's material the Plan names for that idea, in the
   * Plan's order: for the Chatbot to teach from, never to show as a source.
   */
  passages: Passage[];
  /** The exchanges saved so far, oldest first. */
  conversation: Exchange[];
  /** What the Student has just done, which this turn answers. */
  did: StudentDid;
  /**
   * Searches the course material, as the Chatbot asks: within the attempt's
   * own Lesson or Topic, and within the turn's limit.
   */
  search: Search;
};

/** The real path: OpenAI's model, and Voyage's vectors. */
const real: AiServices = { ...openAi, ...voyage };

/**
 * OpenAI and Voyage, unless `VALUEIT_AI_SERVICES=stand-in` asks for the
 * scripted stand-in. The stand-in can be chosen only outside Production.
 */
export function aiServices(): AiServices {
  const chosen = process.env.VALUEIT_AI_SERVICES;
  if (!chosen) return real;
  if (chosen !== "stand-in") {
    throw new Error(
      `VALUEIT_AI_SERVICES must be "stand-in" or unset, not "${chosen}"`,
    );
  }
  if (process.env.VERCEL_ENV === "production") {
    throw new Error(
      "The scripted stand-in for the AI services cannot be chosen on Production",
    );
  }
  return standIn;
}
