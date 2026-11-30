import type { AmountSet, SavedWidget } from "@/widgets/amounts";

/** What a Student did to start a Lesson turn. */
export type StudentDid =
  /** Opened the Lesson, on its first idea. */
  | { kind: "opened" }
  /** Typed a message. */
  | { kind: "said"; words: string };

/** One ended turn: what the Student did and the Chatbot's actual reply. */
export type Exchange = {
  /** The idea the Student was on. */
  idea: number;
  did: StudentDid;
  /** Answered, or declined: the model refused, and the reply is its refusal. */
  ended: "answered" | "declined";
  reply: string;
  /**
   * The web pages the reply cites, in the order they appear. Only an answer
   * that used the web has any. Course material is never one.
   */
  citations: Citation[];
  /** The amounts the reply set on a Widget on screen. */
  amountsSet: AmountSet[];
  /**
   * The Widget the reply built, if any, at its starting amounts. It goes to
   * the page that took the turn. Reopening shows it from the attempt's saved
   * Widgets.
   */
  widget?: SavedWidget;
};

/**
 * A web page the Chatbot cited: the place in the reply where the citation
 * sits, the page's title and its address. The Student sees a link there,
 * beside the claim it supports.
 */
export type Citation = {
  /** Where the citation starts and ends in the reply, as JavaScript counts. */
  start: number;
  end: number;
  title: string;
  /** An http or https address. */
  address: string;
};

/**
 * Why a turn ended in Try again, with nothing saved: the call failed, was cut
 * short, came back empty, or OpenAI stopped it.
 */
export type TryAgain = "failed" | "cut short" | "empty" | "stopped";

/** The longest message a Student can send, in characters. */
export const longestMessage = 2000;
