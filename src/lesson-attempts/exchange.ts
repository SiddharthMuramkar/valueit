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
  reply: string;
  /** The amounts the reply set on a Widget on screen. */
  amountsSet: AmountSet[];
  /**
   * The Widget the reply built, if any, at its starting amounts. It goes to
   * the page that took the turn. Reopening shows it from the attempt's saved
   * Widgets.
   */
  widget?: SavedWidget;
};

/** The longest message a Student can send, in characters. */
export const longestMessage = 2000;
