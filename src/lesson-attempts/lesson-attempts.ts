// Lesson attempts: one Student's run through one Lesson. Code holds where the
// Student is and what was said. The Chatbot is told, and does not decide.
//
// Every function here takes the Student and reads only that Student's records,
// so no request can reach another Student's conversation.

import {
  and,
  asc,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  notExists,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Person } from "@/access/access";
import { accounting101 } from "@/course/accounting-101";
import { database, inTransaction } from "@/db/database";
import {
  exchanges,
  lessonAttempts,
  lessonPlanVersions,
  notes,
} from "@/db/schema";
import {
  correctionsSince,
  latestPublication,
  lessonsWithPlans,
  readPlan,
} from "@/lesson-plans/published-plans";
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
  widgetsOnScreen,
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
  /** The Topic and the Lesson it is an attempt at. */
  topic: string;
  lesson: number;
  number: number;
  versionId: string;
  corrections: Awaited<ReturnType<typeof correctionsSince>>;
  /** The pinned Plan, including any correction adopted on a turn. */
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

/** The Topic page and each Lesson route make the same decision for this Student. */
export async function lessonProgress(student: Person) {
  const [ready, completed] = await Promise.all([
    lessonsWithPlans(topic),
    database()
      .selectDistinct({ lesson: lessonAttempts.lesson })
      .from(lessonAttempts)
      .where(
        and(
          eq(lessonAttempts.studentId, student.id),
          eq(lessonAttempts.topic, topic),
          isNotNull(lessonAttempts.finishedAt),
        ),
      ),
  ]);
  const finished = new Set(completed.map(({ lesson }) => lesson));
  return accounting101.lessons.map((_name, index) => {
    const lesson = index + 1;
    if (!ready.has(lesson)) return { state: "Closed", ready: false } as const;
    if (finished.has(lesson))
      return { state: "Finished", ready: true } as const;
    return {
      state: lesson === 1 || finished.has(lesson - 1) ? "Next" : "Closed",
      ready: true,
    } as const;
  });
}

export async function isOpen(student: Person, lesson: number) {
  const progress = (await lessonProgress(student))[lesson - 1];
  return !!progress && progress.state !== "Closed";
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

  const published = await latestPublication(topic, lesson);
  await database()
    .insert(lessonAttempts)
    .values({ studentId: student.id, topic, lesson, ...published })
    // Two first requests at once: the other one started it.
    .onConflictDoNothing();
  const started = await findAttempt(student, lesson);
  if (!started) throw new Error(`Lesson ${lesson} could not be started`);
  return started;
}

/** Takes a finished Lesson again. Repeated submissions of the same form start one attempt. */
export async function takeAgain(
  student: Person,
  lesson: number,
  finishedNumber: number,
) {
  const latest = await findAttempt(student, lesson);
  if (!latest?.finished || latest.number !== finishedNumber) return;
  const published = await latestPublication(topic, lesson);
  await database()
    .insert(lessonAttempts)
    .values({
      studentId: student.id,
      topic,
      lesson,
      number: finishedNumber + 1,
      ...published,
    })
    .onConflictDoNothing();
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
  if (
    !answer ||
    !testIntuition ||
    asked.shown?.versionId !== attempt.versionId ||
    asked.shown.question !== testIntuition.asked.number
  )
    return undefined;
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
export async function goOn(
  student: Person,
  lesson: number,
  expectedNumber?: string | null,
) {
  const attempt = await findAttempt(student, lesson);
  if (
    !attempt ||
    attempt.finished ||
    (expectedNumber && expectedNumber !== String(attempt.number))
  )
    return false;
  if (!mayGoOn(attempt.idea, attempt.conversation)) return false;

  const fromHere = and(
    eq(lessonAttempts.id, attempt.id),
    eq(lessonAttempts.currentIdea, attempt.idea.number),
    eq(lessonAttempts.planVersionId, attempt.versionId),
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

  if (
    !attempt.plan.testIntuitions.every((question) =>
      picksOn(question.number, attempt.conversation).some((pick) => pick.right),
    )
  )
    return false;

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
export type EndedTurn = Omit<Exchange, "place" | "widget" | "planChanged"> & {
  /** The reply exactly as the model wrote it. */
  replyAsWritten: string;
  /** The amounts on each Widget on screen, as the Chatbot was given them. */
  given: AmountsOnScreen;
  /** Each Widget the reply built. */
  built: SavedWidget[];
  /** Where the corrected attempt resumes, when this turn adopts a new Plan. */
  correctedIdea?: number;
};

/**
 * Saves a turn that has ended, as the next exchange of the conversation,
 * together with the Widgets it built and the amounts it set: all of it, or
 * none. Returns nothing when another turn ended first and took that place.
 */
export async function saveExchange(
  attempt: Attempt,
  {
    did,
    ended,
    idea,
    reply,
    citations,
    amountsSet,
    replyAsWritten,
    given,
    built,
    correctedIdea,
  }: EndedTurn,
): Promise<Exchange | undefined> {
  const exchange = {
    place: attempt.conversation.length + 1,
    idea,
    did,
    ended,
    reply,
    citations,
    amountsSet,
  };
  const correction = correctedIdea !== undefined && attempt.corrections.at(-1);
  const db = database();
  const later = alias(lessonAttempts, "later_attempt");
  const samePosition = db
    .select({ id: lessonAttempts.id })
    .from(lessonAttempts)
    .where(
      and(
        eq(lessonAttempts.id, attempt.id),
        eq(lessonAttempts.planVersionId, attempt.versionId),
        eq(lessonAttempts.currentIdea, attempt.idea.number),
        attempt.finished
          ? and(
              isNotNull(lessonAttempts.finishedAt),
              // A slow turn on the finished attempt may have outlived a retake.
              notExists(
                db
                  .select({ id: later.id })
                  .from(later)
                  .where(
                    and(
                      eq(later.studentId, lessonAttempts.studentId),
                      eq(later.topic, lessonAttempts.topic),
                      eq(later.lesson, lessonAttempts.lesson),
                      gt(later.number, lessonAttempts.number),
                    ),
                  ),
              ),
            )
          : isNull(lessonAttempts.finishedAt),
      ),
    )
    .for("update");
  try {
    await db.batch([
      db.insert(exchanges).values({
        // A stale tab cannot append to an idea or version the Student has left.
        // A missing id makes the whole batch roll back, including its Widgets.
        attemptId: sql`(${samePosition})`,
        ...exchange,
        replyAsWritten,
        builtWidgets: built,
        amounts: given,
      }),
      ...(correction
        ? [
            db
              .update(notes)
              .set({ planVersionId: attempt.versionId })
              .where(
                and(
                  eq(notes.attemptId, attempt.id),
                  isNull(notes.planVersionId),
                ),
              ),
            db
              .update(lessonAttempts)
              .set({
                planVersionId: correction.versionId,
                publicationNumber: correction.number,
                currentIdea: correctedIdea,
              })
              .where(eq(lessonAttempts.id, attempt.id)),
          ]
        : []),
      ...built.map((widget) =>
        saveBuilt(attempt.id, widget, Object.hasOwn(given, widget.surfaceId)),
      ),
      ...amountsSet.map((amountSet) => saveAmountSet(attempt.id, amountSet)),
    ]);
  } catch (error) {
    if (attemptMoved(error)) return undefined;
    throw error;
  }
  return exchange;
}

/** Another tab changed the idea or Plan, or already saved this place. */
function attemptMoved(error: unknown) {
  const conflict = (cause: unknown) =>
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    (cause.code === "23505" ||
      (cause.code === "23502" &&
        "column" in cause &&
        cause.column === "attempt_id" &&
        "table" in cause &&
        cause.table === "exchanges"));
  return conflict(error) || (error instanceof Error && conflict(error.cause));
}

/**
 * Saves the amounts the Student has left on the Widgets on screen in their
 * attempt at a Lesson. Amounts no slider can hold are left out.
 */
export async function leaveAmounts(
  student: Person,
  lesson: number,
  sent: AmountsOnScreen,
  expectedNumber?: string | null,
) {
  // Saving may finish after Take again. Apply the move to its original attempt.
  const number = expectedNumber == null ? undefined : Number(expectedNumber);
  if (
    number !== undefined &&
    (!Number.isInteger(number) || number < 1 || number > 2147483647)
  )
    return;
  const attempt = await findAttempt(student, lesson, number);
  if (!attempt) return;
  const visible = attempt.finished
    ? attempt.widgets
    : widgetsOnScreen(attempt.widgets);
  for (const widget of visible) {
    if (Object.hasOwn(sent, widget.surfaceId)) {
      await saveAmountsLeft(attempt.id, [widget], sent);
    }
  }
}

export async function findAttempt(
  student: Person,
  lesson: number,
  number?: number,
): Promise<Attempt | undefined> {
  const db = database();
  const [found] = await db
    .select({
      id: lessonAttempts.id,
      startedAt: lessonAttempts.startedAt,
      topic: lessonAttempts.topic,
      lesson: lessonAttempts.lesson,
      number: lessonAttempts.number,
      currentIdea: lessonAttempts.currentIdea,
      versionId: lessonPlanVersions.id,
      planTopic: lessonPlanVersions.topic,
      publication: lessonAttempts.publicationNumber,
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
        number === undefined ? undefined : eq(lessonAttempts.number, number),
      ),
    )
    .orderBy(desc(lessonAttempts.number))
    .limit(1);
  if (!found) return undefined;

  const plan = readPlan(found.planAsWritten);
  const idea = plan.ideas.find(({ number }) => number === found.currentIdea);
  if (!idea) {
    throw new Error(`Lesson ${lesson}'s Plan has no idea ${found.currentIdea}`);
  }
  const conversation = await db
    .select({
      place: exchanges.place,
      idea: exchanges.idea,
      did: exchanges.did,
      ended: exchanges.ended,
      reply: exchanges.reply,
      citations: exchanges.citations,
      amountsSet: exchanges.amountsSet,
    })
    .from(exchanges)
    .where(eq(exchanges.attemptId, found.id))
    .orderBy(asc(exchanges.place));
  return {
    id: found.id,
    versionId: found.versionId,
    corrections: await correctionsSince(
      found.planTopic,
      lesson,
      found.publication,
    ),
    startedAt: found.startedAt,
    topic: found.topic,
    lesson: found.lesson,
    number: found.number,
    plan,
    planAsWritten: found.planAsWritten,
    materialVersionId: found.materialVersionId,
    idea,
    finished: found.finishedAt !== null,
    conversation,
    widgets: await widgetsSavedWith(found.id),
  };
}
