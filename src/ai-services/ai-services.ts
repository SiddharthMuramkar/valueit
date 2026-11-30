import type { Person } from "@/access/access";
import type { Passage } from "@/course-material/passage";
import { database } from "@/db/database";
import { usageRecords } from "@/db/schema";
import type {
  Exchange,
  Picked,
  StudentDid,
  TryAgain,
} from "@/lesson-attempts/exchange";
import type { TestIntuition } from "@/lesson-plans/read-lesson-plan";
import type { SavedWidget } from "@/widgets/amounts";
import { type ModelJob, model } from "./model-jobs";
import { openAi } from "./openai";
import { standIn } from "./stand-in";

/**
 * The AI services boundary: the single place that talks to OpenAI. Everything
 * else asks through `aiServicesFor()`, one function for each model job.
 */
export type AiServices = {
  /**
   * Teaches one turn: the Chatbot's reply to what the Student did, as the
   * model wrote it, with any Widget it built.
   */
  teach(turn: TeachingTurn): Promise<Taught>;
  writeStudentNote(lesson: TeachingNoteInput): Promise<string | null>;
};

/** The private inputs for updating one Student's teaching note. */
export type TeachingNoteInput = {
  previousTeachingNote: string | null;
  conversation: Exchange[];
};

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
   * Set when the Widget in the model's reply failed the Widget check: that
   * reply, and why its Widget failed. The model is asked for the Widget again.
   */
  repair?: { reply: string; reason: string };
};

/** How a teaching call ended. */
export type Taught =
  | { ended: "answered" | "declined"; reply: string }
  | { ended: "try again"; because: TryAgain };

/** What one call used, as the service reported it. */
export type Used = { inputTokens: number; outputTokens: number };

/**
 * One call to a model, as the way to it reports the call. `used` is missing
 * when no reply came back to say.
 */
export type Call<Result> = { result: Result; used?: Used };

/** A way to the model: OpenAI, or the scripted stand-in for it. */
export type ModelPath = {
  teach(turn: TeachingTurn): Promise<Call<Taught>>;
  writeStudentNote(lesson: TeachingNoteInput): Promise<Call<string | null>>;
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
    teach: (turn) => recorded(student, "teach", () => path.teach(turn)),
  };
}

/** Makes one call, and records it against the Student. */
async function recorded<Result>(
  student: Person,
  job: ModelJob,
  call: () => Promise<Call<Result>>,
): Promise<Result> {
  let used: Used | undefined;
  try {
    const made = await call();
    used = made.used;
    return made.result;
  } finally {
    await database()
      .insert(usageRecords)
      .values({ studentId: student.id, job, model, ...used });
  }
}

/**
 * OpenAI, unless `VALUEIT_AI_SERVICES=stand-in` asks for the scripted stand-in.
 * The stand-in can be chosen only outside Production.
 */
export function modelPath(): ModelPath {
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
