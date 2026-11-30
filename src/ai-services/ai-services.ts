import type { Passage } from "@/course-material/passage";
import type { Exchange, StudentDid } from "@/lesson-attempts/exchange";
import { openAi } from "./openai";
import { standIn } from "./stand-in";

/**
 * The AI services boundary: the single place that talks to OpenAI. Everything
 * else asks through `aiServices()`, one function for each model job.
 */
export type AiServices = {
  /** Teaches one turn: the Chatbot's reply to what the Student did. */
  teach(turn: TeachingTurn): Promise<string>;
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
};

/**
 * OpenAI, unless `VALUEIT_AI_SERVICES=stand-in` asks for the scripted stand-in.
 * The stand-in can be chosen only outside Production.
 */
export function aiServices(): AiServices {
  const chosen = process.env.VALUEIT_AI_SERVICES;
  if (!chosen) return openAi;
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
