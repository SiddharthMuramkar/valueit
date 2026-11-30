import type { AmountSet, SavedWidget } from "@/widgets/amounts";

/** What a Student did to start a Lesson turn. */
type StudentAction =
  /** Opened the idea they are on: the Lesson's first, or the next after Go on. */
  | { kind: "opened" }
  /** Typed a message. */
  | { kind: "said"; words: string }
  /**
   * Picked an answer to the Test intuition of the idea they are on. Code marks
   * it right or wrong from the Plan, never the Chatbot.
   */
  | {
      kind: "picked";
      testIntuition: number;
      /** The answer's letter in the Plan: a, b, c or d. */
      answer: string;
      /** The answer, as the Plan words it. */
      text: string;
      right: boolean;
    }
  /** Pressed I'm stuck. */
  | { kind: "stuck" };

export type StudentDid = StudentAction & {
  /** Earlier picks stay in the conversation when a correction replaces their question. */
  replacedQuestions?: number[];
};

/** A pick, as code recorded it. */
export type Picked = Extract<StudentDid, { kind: "picked" }>;

export function pickedOnEarlierQuestion(did: Picked) {
  return did.replacedQuestions?.includes(did.testIntuition) === true;
}

/**
 * What the browser asks a turn for. A pick names only its answer: whether it
 * is right is the server's to say.
 */
export type TurnAsked =
  | Exclude<StudentDid, Picked>
  | {
      kind: "picked";
      answer: string;
      shown?: { versionId: string; question: number };
    };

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
  /** The page must show the corrected Plan after this turn. */
  planChanged?: boolean;
};

/** The longest message a Student can send, in characters. */
export const longestMessage = 2000;

/** The picks made on one Test intuition, oldest first. */
export function picksOn(
  testIntuition: number,
  conversation: Pick<Exchange, "did">[],
): Picked[] {
  const replaced = conversation.findLastIndex(({ did }) =>
    did.replacedQuestions?.includes(testIntuition),
  );
  return conversation
    .slice(replaced + 1)
    .flatMap(({ did }) =>
      did.kind === "picked" && did.testIntuition === testIntuition ? [did] : [],
    );
}

/**
 * Whether the Student may go on from the idea they are on: once its Test
 * intuition is right, or, for an idea with none, once the Chatbot has opened
 * it. Code decides this, never the Chatbot.
 */
export function mayGoOn(
  idea: { number: number; testIntuition?: number },
  conversation: Pick<Exchange, "idea" | "did">[],
) {
  if (idea.testIntuition !== undefined) {
    return picksOn(idea.testIntuition, conversation).some(({ right }) => right);
  }
  return conversation.some(
    ({ idea: on, did }) => on === idea.number && did.kind === "opened",
  );
}
