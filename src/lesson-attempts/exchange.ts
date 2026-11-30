import type { WidgetMessages } from "@/widgets/building-blocks";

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
  reply: string;
  /**
   * The Widget the reply built, if any. It goes to the page that took the
   * turn, and is not saved with the exchange.
   */
  widget?: WidgetMessages;
};

/** The longest message a Student can send, in characters. */
export const longestMessage = 2000;
