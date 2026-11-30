// Lesson attempts: one Student's run through one Lesson. Code holds where the
// Student is and what was said. The Chatbot is told, and does not decide.
//
// Every function here takes the Student and reads only that Student's records,
// so no request can reach another Student's conversation.

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Person } from "@/access/access";
import { accounting101 } from "@/course/accounting-101";
import { database, inTransaction } from "@/db/database";
import { exchanges, lessonAttempts, lessonPlanVersions } from "@/db/schema";
import { latestPlanVersion, readPlan } from "@/lesson-plans/published-plans";
import type {
  Idea,
  LessonPlan,
  TestIntuition,
} from "@/lesson-plans/read-lesson-plan";
import { updateStudentNote } from "@/student-notes/student-notes";
import type { AmountsOnScreen, SavedWidget } from "@/widgets/amounts";
import {
  saveAmountSet,
  saveAmountsLeft,
  saveBuilt,
  widgetsSavedWith,
} from "@/widgets/saved-widgets";
import {
  type Exchange,
  hasOpened,
  mayGoOn,
  type Picked,
  picksOn,
  type StudentDid,
  type TurnAsked,
} from "./exchange";

const topic = accounting101.slug;

export type Attempt = {
  id: string;
  startedAt: Date;
  /** The Plan version the attempt started on, and stays on. */
  plan: LessonPlan;
  /** That Plan as written. */
  planAsWritten: string;
  /** The version of the course material that Plan rests on. */
  materialVersionId: string | null;
  /** The idea the Student is on. */
  idea: Idea;
  /**
   * Whether the Student has reached "What to keep", having got every Test
   * intuition right. A finished attempt stays on its last idea.
   */
  finished: boolean;
  /** Every turn that has ended, oldest first. */
  conversation: Exchange[];
  /** The Widgets saved with it that pass the check as they open, oldest first. */
  widgets: SavedWidget[];
};

/**
 * Lesson 1 is open to every approved Student. Each later Lesson is to open
 * when the one before is finished; until that is built, they stay closed.
 */
export function isOpen(lesson: number) {
  return lesson === 1;
}

/**
 * The Student's attempt at a Lesson. Opening the Lesson for the first time
 * starts it, on the latest version of the Plan.
 */
export async function attemptAt(
  student: Person,
  lesson: number,
): Promise<Attempt> {
  const attempt = await findAttempt(student, lesson);
  if (attempt) return attempt;

  const planVersionId = await latestPlanVersion(topic, lesson);
  await database()
    .insert(lessonAttempts)
    .values({ studentId: student.id, topic, lesson, planVersionId })
    // Two first requests at once: the other one started it.
    .onConflictDoNothing();
  const started = await findAttempt(student, lesson);
  if (!started) throw new Error(`Lesson ${lesson} could not be started`);
  return started;
}

/** Whether the Chatbot has opened the idea the Student is on. */
export function hasOpenedIdea({ idea, conversation }: Attempt) {
  return hasOpened(idea.number, conversation);
}

/**
 * The Test intuition of the idea the Student is on, where it has one, with the
 * picks made on it so far.
 */
export function testIntuitionOn({
  idea,
  plan,
  conversation,
}: Attempt): { asked: TestIntuition; picks: Picked[] } | undefined {
  const asked = plan.testIntuitions.find(
    ({ number }) => number === idea.testIntuition,
  );
  return asked && { asked, picks: picksOn(asked.number, conversation) };
}

/**
 * What the Student did, as a turn records it. A pick is marked right or wrong
 * from the Plan. Gives nothing for a pick that cannot be made now: the idea
 * has no Test intuition, its answer is already picked, or the right one is.
 */
export function asRecorded(
  attempt: Attempt,
  asked: TurnAsked,
): StudentDid | undefined {
  if (asked.kind !== "picked") return asked;
  const testIntuition = testIntuitionOn(attempt);
  const answer = testIntuition?.asked.answers.find(
    ({ letter }) => letter === asked.answer,
  );
  if (!testIntuition || !answer) return undefined;
  const { asked: question, picks } = testIntuition;
  if (picks.some((pick) => pick.right || pick.answer === asked.answer)) {
    return undefined;
  }
  return {
    kind: "picked",
    testIntuition: question.number,
    answer: answer.letter,
    text: answer.text,
    right: answer.right,
  };
}

/**
 * Moves the Student on from the idea they are on: to the next idea, which the
 * Chatbot then opens, or from the last to "What to keep", which finishes the
 * attempt. Refused, returning false, until the idea's Test intuition is
 * right, or, for an idea with none, until the Chatbot has opened it.
 */
export async function goOn(student: Person, lesson: number) {
  const attempt = await findAttempt(student, lesson);
  if (!attempt || attempt.finished) return false;
  if (!mayGoOn(attempt.idea, attempt.conversation)) return false;

  const fromHere = and(
    eq(lessonAttempts.id, attempt.id),
    eq(lessonAttempts.currentIdea, attempt.idea.number),
    isNull(lessonAttempts.finishedAt),
  );
  if (attempt.idea.number < attempt.plan.ideas.length) {
    const moved = await database()
      .update(lessonAttempts)
      .set({ currentIdea: attempt.idea.number + 1 })
      .where(fromHere)
      .returning({ id: lessonAttempts.id });
    return moved.length > 0;
  }

  return inTransaction(async (db) => {
    // Serialize finishes per Student so concurrent Lessons both build on the
    // last committed note. Other Students and ordinary turns need no lock.
    await db.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('student_notes'), hashtext(${student.id}))`,
    );
    const [finished] = await db
      .update(lessonAttempts)
      .set({ finishedAt: sql`clock_timestamp()` })
      .where(fromHere)
      .returning({ at: lessonAttempts.finishedAt });
    if (!finished?.at) return false;
    const finishedAt = finished.at;
    // Neon normally closes an idle transaction after five minutes. Allow
    // the note call the same window as the Go on route.
    await db.execute(
      sql`SET LOCAL idle_in_transaction_session_timeout = '800s'`,
    );
    try {
      // A savepoint keeps a failed note write from rolling back completion.
      await db.transaction((savepoint) =>
        updateStudentNote(savepoint, student, attempt.conversation, finishedAt),
      );
    } catch {
      console.warn(
        "Could not update the Student's note after finishing the Lesson.",
      );
    }
    return true;
  });
}

/** A turn that has ended, as it is saved. */
export type EndedTurn = Omit<Exchange, "idea" | "widget"> & {
  /** The reply exactly as the model wrote it. */
  replyAsWritten: string;
  /** The amounts on each Widget on screen, as the Chatbot was given them. */
  given: AmountsOnScreen;
  /** Each Widget the reply built. */
  built: SavedWidget[];
};

/**
 * Saves a turn that has ended, as the next exchange of the conversation,
 * together with the Widgets it built and the amounts it set: all of it, or
 * none. Returns nothing when another turn ended first and took that place.
 */
export async function saveExchange(
  attempt: Attempt,
  { did, ended, reply, amountsSet, replyAsWritten, given, built }: EndedTurn,
): Promise<Exchange | undefined> {
  const exchange = {
    idea: attempt.idea.number,
    did,
    ended,
    reply,
    amountsSet,
  };
  try {
    await database().batch([
      database()
        .insert(exchanges)
        .values({
          attemptId: attempt.id,
          place: attempt.conversation.length + 1,
          ...exchange,
          replyAsWritten,
          amounts: given,
        }),
      ...amountsSet.map((amountSet) => saveAmountSet(attempt.id, amountSet)),
      ...built.map((widget) => saveBuilt(attempt.id, widget)),
    ]);
  } catch (error) {
    if (tookThePlace(error)) return undefined;
    throw error;
  }
  return exchange;
}

/** Whether saving failed because another turn had saved that place first. */
function tookThePlace(error: unknown) {
  const uniqueViolation = (cause: unknown) =>
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    cause.code === "23505";
  return (
    uniqueViolation(error) ||
    (error instanceof Error && uniqueViolation(error.cause))
  );
}

/**
 * Saves the amounts the Student has left on the Widgets on screen in their
 * attempt at a Lesson. Amounts no slider can hold are left out.
 */
export async function leaveAmounts(
  student: Person,
  lesson: number,
  sent: AmountsOnScreen,
) {
  const attempt = await findAttempt(student, lesson);
  if (attempt) await saveAmountsLeft(attempt.id, attempt.widgets, sent);
}

async function findAttempt(
  student: Person,
  lesson: number,
): Promise<Attempt | undefined> {
  const db = database();
  const [found] = await db
    .select({
      id: lessonAttempts.id,
      startedAt: lessonAttempts.startedAt,
      currentIdea: lessonAttempts.currentIdea,
      finishedAt: lessonAttempts.finishedAt,
      planAsWritten: lessonPlanVersions.markdown,
      materialVersionId: lessonPlanVersions.materialVersionId,
    })
    .from(lessonAttempts)
    .innerJoin(
      lessonPlanVersions,
      eq(lessonPlanVersions.id, lessonAttempts.planVersionId),
    )
    .where(
      and(
        eq(lessonAttempts.studentId, student.id),
        eq(lessonAttempts.topic, topic),
        eq(lessonAttempts.lesson, lesson),
      ),
    );
  if (!found) return undefined;

  const plan = readPlan(found.planAsWritten);
  const idea = plan.ideas.find(({ number }) => number === found.currentIdea);
  if (!idea) {
    throw new Error(`Lesson ${lesson}'s Plan has no idea ${found.currentIdea}`);
  }
  const conversation = await db
    .select({
      idea: exchanges.idea,
      did: exchanges.did,
      ended: exchanges.ended,
      reply: exchanges.reply,
      amountsSet: exchanges.amountsSet,
    })
    .from(exchanges)
    .where(eq(exchanges.attemptId, found.id))
    .orderBy(asc(exchanges.place));
  return {
    id: found.id,
    startedAt: found.startedAt,
    plan,
    planAsWritten: found.planAsWritten,
    materialVersionId: found.materialVersionId,
    idea,
    finished: found.finishedAt !== null,
    conversation,
    widgets: await widgetsSavedWith(found.id),
  };
}
