import type { AmountSet, SavedWidget } from "@/widgets/amounts";

/** The Lesson attempt on the sending page, including saves delayed by navigation. */
export const attemptHeader = "X-Lesson-Attempt";

/** What a Student did to start a Lesson turn. */
type StudentAction =
  /** Opened the idea they are on: the Lesson's first, or the next after Go on. */
  | { kind: "opened" }
  /** Typed a message. */
  | { kind: "said"; words: string }
  /** Pressed a named Chatbot control on a checked Widget. */
  | { kind: "widget"; widget: string; label: string }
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
  /** An adopting turn may be declined. Keep the refusal itself verbatim. */
  correctionBeforeRefusal?: string;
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
  /** Its persisted place in the attempt, counted from 1. */
  place: number;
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
  /** Other existing Widgets whose pieces the same reply updated. */
  otherWidgetsChanged?: SavedWidget[];
  /** Reopen the Lesson on the correction adopted by this turn. */
  planChanged?: boolean;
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

/** Whether the Chatbot has opened an idea: it opens each one once. */
export function hasOpened(
  idea: number,
  conversation: Pick<Exchange, "idea" | "did">[],
) {
  return conversation.some(
    (exchange) => exchange.idea === idea && exchange.did.kind === "opened",
  );
}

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
  return hasOpened(idea.number, conversation);
}

/** What the Student did, in their own words or as ValueIt puts it for them. */
export function whatTheStudentDid(
  did: Exclude<StudentDid, { kind: "opened" }>,
) {
  switch (did.kind) {
    case "widget":
      return did.label;
    case "said":
      return did.words;
    case "picked":
      return `I pick ${did.answer}: ${did.text}`;
    case "stuck":
      return "I’m stuck.";
  }
}
