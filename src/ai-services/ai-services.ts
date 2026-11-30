import type { Person } from "@/access/access";
import type { Passage } from "@/course-material/passage";
import { database } from "@/db/database";
import { usageRecords } from "@/db/schema";
import type {
  Citation,
  Exchange,
  Picked,
  StudentDid,
  TryAgain,
} from "@/lesson-attempts/exchange";
import type { TestIntuition } from "@/lesson-plans/read-lesson-plan";
import type { SavedWidget } from "@/widgets/amounts";
import { searchPhraseSetting } from "./embedding-settings";
import { type ModelJob, model } from "./model-jobs";
import { openAi } from "./openai";
import type { Search } from "./searching";
import { standIn } from "./stand-in";
import { voyage } from "./voyage";

/**
 * The AI services boundary: the single place that talks to OpenAI and to
 * Voyage. Everything else asks through `aiServicesFor()`, one function for
 * each model job, and for Voyage's vectors through `modelPath()`.
 */
export type AiServices = {
  /**
   * Judges whether a typed message asks how an idea applies today, before the
   * teaching call. A small job of its own, offered no web search.
   */
  judgeToday(message: MessageToJudge): Promise<Judged>;
  /**
   * Teaches one turn: the Chatbot's reply to what the Student did, as the
   * model wrote it, with any Widget it built.
   */
  teach(turn: TeachingTurn): Promise<Taught>;
  writeStudentNote(lesson: TeachingNoteInput): Promise<string | null>;
  embedSearchPhrase(phrase: string, signal: AbortSignal): Promise<number[]>;
};

/** The private inputs for updating one Student's teaching note. */
export type TeachingNoteInput = {
  previousTeachingNote: string | null;
  conversation: Exchange[];
};

/** A typed message, as the judging job sees it. */
export type MessageToJudge = {
  /** The Student's words. */
  words: string;
  /** The Chatbot's last words, which the message may be answering. */
  answering?: string;
};

/**
 * Whether a typed message asks how an idea applies today, in any words:
 * it does, it does not, or it could be read either way.
 */
export type AboutToday = "today" | "not today" | "unclear";

/** How a judging call ended. */
export type Judged =
  | { ended: "judged"; aboutToday: AboutToday }
  | { ended: "try again"; because: TryAgain };

/** What the server puts together for the model on a Lesson turn. */
export type TeachingTurn = {
  standingRules: string;
  /** Private teaching context from an earlier finished Lesson. */
  studentNote?: string;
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
  /**
   * The passages of Damodaran's material the Plan names for that idea, in the
   * Plan's order: for the Chatbot to teach from, never to show as a source.
   */
  passages: Passage[];
  /** The description of the Building blocks a Widget is built from. */
  buildingBlocks: string;
  /** The Widgets on screen, each with the amounts the Student has left on it. */
  onScreen: SavedWidget[];
  /** The exchanges saved so far, oldest first. */
  conversation: Exchange[];
  /** What the Student has just done, which this turn answers. */
  did: StudentDid;
  /**
   * Whether the Student's typed message asks how an idea applies today, as
   * the judging job saw it. Nothing else the Student does is judged. Web
   * search is offered only when it does; when it is unclear, the Chatbot asks
   * the Student which they meant.
   */
  aboutToday?: AboutToday;
  /**
   * Searches the course material, as the Chatbot asks: within the attempt's
   * own Lesson or Topic, and within the turn's limit.
   */
  search: Search;
  /**
   * Set when the Widget in the model's reply failed the Widget check: that
   * reply, and why its Widget failed. The model is asked for the Widget again.
   */
  repair?: { reply: string; reason: string };
};

/** How a teaching call ended. */
export type Taught =
  | { ended: "answered" | "declined"; reply: string; citations: Citation[] }
  | { ended: "try again"; because: TryAgain };

/** What one call used, as the service reported it. */
export type Used = {
  inputTokens?: number;
  outputTokens?: number;
  /** The calls the model made to web search. */
  webSearches: number;
};

/**
 * One call to a model, as the way to it reports the call. `used` is missing
 * when no reply came back to say.
 */
export type Call<Result> = { result: Result; used?: Used };

/** A way to the models: OpenAI and Voyage, or the scripted stand-in for them. */
export type ModelPath = {
  judgeToday(message: MessageToJudge): Promise<Call<Judged>>;
  teach(turn: TeachingTurn): Promise<Call<Taught>>;
  writeStudentNote(lesson: TeachingNoteInput): Promise<Call<string | null>>;
  /**
   * Embeds passages' text at import, with the setting for stored passages:
   * one vector for each text, in order. Only the text is sent.
   */
  embedPassages(texts: string[]): Promise<number[][]>;
  /**
   * Embeds the phrase the Chatbot asked to search for, with the setting for
   * search phrases. Only the phrase is sent. Stops when `signal` aborts.
   */
  embedSearchPhrase(
    phrase: string,
    signal: AbortSignal,
  ): Promise<Call<number[]>>;
};

/**
 * The AI services, for calls made on the Student's behalf. Each call writes a
 * usage record against the Student, whatever it comes to.
 */
export function aiServicesFor(student: Person): AiServices {
  const path = modelPath();
  return {
    writeStudentNote: (lesson) =>
      recorded(student, "writeStudentNote", () =>
        path.writeStudentNote(lesson),
      ),
    judgeToday: (message) =>
      recorded(student, "judge today", () => path.judgeToday(message)),
    teach: (turn) => recorded(student, "teach", () => path.teach(turn)),
    embedSearchPhrase: (phrase, signal) =>
      recorded(
        student,
        "embedSearchPhrase",
        () => path.embedSearchPhrase(phrase, signal),
        searchPhraseSetting.model,
      ),
  };
}

/** Makes one call, and records it against the Student. */
async function recorded<Result>(
  student: Person,
  job: ModelJob,
  call: () => Promise<Call<Result>>,
  modelName: string = model,
): Promise<Result> {
  let used: Used | undefined;
  try {
    const made = await call();
    used = made.used;
    return made.result;
  } finally {
    await database()
      .insert(usageRecords)
      .values({ studentId: student.id, job, model: modelName, ...used });
  }
}

/** The real path: OpenAI's model, and Voyage's vectors. */
const real: ModelPath = { ...openAi, ...voyage };

/**
 * OpenAI and Voyage, unless `VALUEIT_AI_SERVICES=stand-in` asks for the
 * scripted stand-in. The stand-in can be chosen only outside Production.
 */
export function modelPath(): ModelPath {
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
