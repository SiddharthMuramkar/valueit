import type { Exchange, Picked, StudentDid } from "@/lesson-attempts/exchange";
import type { TestIntuition } from "@/lesson-plans/read-lesson-plan";
import type { SavedWidget } from "@/widgets/amounts";
import { openAi } from "./openai";
import { standIn } from "./stand-in";

/**
 * The AI services boundary: the single place that talks to OpenAI. Everything
 * else asks through `aiServices()`, one function for each model job.
 */
export type AiServices = {
  /**
   * Teaches one turn: the Chatbot's reply to what the Student did, as the
   * model wrote it, with any Widget it built.
   */
  teach(turn: TeachingTurn): Promise<string>;
};

/** What the server puts together for the model on a Lesson turn. */
export type TeachingTurn = {
  standingRules: string;
  /** The attempt's Lesson Plan, as written. */
  plan: string;
  /** The idea the Student is on, and the Widget brief it opens beside. */
  idea: { number: number; of: number; title: string; widgetBrief: string };
  /**
   * The idea's Test intuition, where it has one, as the Plan gives it, and the
   * picks made on it before this turn. Code holds the picks, and shows the
   * question and its answers; the Chatbot is told them.
   */
  testIntuition?: { asked: TestIntuition; picks: Picked[] };
  /**
   * Whether the Student has reached "What to keep", which finished the
   * Lesson. They stay on its last idea.
   */
  finished?: boolean;
  /** The description of the Building blocks a Widget is built from. */
  buildingBlocks: string;
  /** The Widgets on screen, each with the amounts the Student has left on it. */
  onScreen: SavedWidget[];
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
