// Lesson attempts: one Student's run through one Lesson. Code holds where the
// Student is and what was said. The Chatbot is told, and does not decide.
//
// Every function here takes the Student and reads only that Student's records,
// so no request can reach another Student's conversation.

import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Person } from "@/access/access";
import { accounting101 } from "@/course/accounting-101";
import { database } from "@/db/database";
import { exchanges, lessonAttempts, lessonPlanVersions } from "@/db/schema";
import {
  correctionsSince,
  latestPublication,
  readPlan,
} from "@/lesson-plans/published-plans";
import type {
  Idea,
  LessonPlan,
  TestIntuition,
} from "@/lesson-plans/read-lesson-plan";
import type { AmountsOnScreen, SavedWidget } from "@/widgets/amounts";
import {
  saveAmountSet,
  saveAmountsLeft,
  saveBuilt,
  widgetsSavedWith,
} from "@/widgets/saved-widgets";
import {
  type Exchange,
  mayGoOn,
  type Picked,
  picksOn,
  type StudentDid,
  type TurnAsked,
} from "./exchange";

const topic = accounting101.slug;

export type Attempt = {
  id: string;
  versionId: string;
  corrections: Awaited<ReturnType<typeof correctionsSince>>;
  /** The pinned Plan, including any correction adopted on a turn. */
  plan: LessonPlan;
  /** That Plan as written. */
  planAsWritten: string;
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

/** Whether the Chatbot has opened the idea the Student is on. */
export function hasOpenedIdea({ idea, conversation }: Attempt) {
  return conversation.some(
    (exchange) =>
      exchange.idea === idea.number && exchange.did.kind === "opened",
  );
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
export async function goOn(student: Person, lesson: number) {
  const attempt = await findAttempt(student, lesson);
  if (!attempt || attempt.finished) return false;
  if (!mayGoOn(attempt.idea, attempt.conversation)) return false;

  const last = attempt.idea.number === attempt.plan.ideas.length;
  if (
    last &&
    !attempt.plan.testIntuitions.every((question) =>
      picksOn(question.number, attempt.conversation).some((pick) => pick.right),
    )
  )
    return false;
  const moved = await database()
    .update(lessonAttempts)
    .set(
      last
        ? { finishedAt: new Date() }
        : { currentIdea: attempt.idea.number + 1 },
    )
    .where(
      and(
        eq(lessonAttempts.id, attempt.id),
        // Pressed twice, or in two tabs: the Student goes on once.
        eq(lessonAttempts.currentIdea, attempt.idea.number),
        eq(lessonAttempts.planVersionId, attempt.versionId),
        isNull(lessonAttempts.finishedAt),
      ),
    )
    .returning({ id: lessonAttempts.id });
  return moved.length > 0;
}

/** A turn that has ended, as it is saved. */
export type EndedTurn = Omit<Exchange, "widget" | "planChanged"> & {
  /** The reply exactly as the model wrote it. */
  replyAsWritten: string;
  /** The amounts on each Widget on screen, as the Chatbot was given them. */
  given: AmountsOnScreen;
  /** Each Widget the reply built. */
  built: SavedWidget[];
  /** The corrected idea taught on this turn, when a correction was due. */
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
    idea,
    reply,
    amountsSet,
    replyAsWritten,
    given,
    built,
    correctedIdea,
  }: EndedTurn,
): Promise<Exchange | undefined> {
  const exchange = {
    idea,
    did,
    reply,
    amountsSet,
  };
  const correction = correctedIdea !== undefined && attempt.corrections.at(-1);
  const db = database();
  const samePosition = db
    .select({ id: lessonAttempts.id })
    .from(lessonAttempts)
    .where(
      and(
        eq(lessonAttempts.id, attempt.id),
        eq(lessonAttempts.planVersionId, attempt.versionId),
        eq(lessonAttempts.currentIdea, attempt.idea.number),
        attempt.finished
          ? isNotNull(lessonAttempts.finishedAt)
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
        place: attempt.conversation.length + 1,
        ...exchange,
        replyAsWritten,
        amounts: given,
      }),
      ...(correction
        ? [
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
      ...amountsSet.map((amountSet) => saveAmountSet(attempt.id, amountSet)),
      ...built.map((widget) => saveBuilt(attempt.id, widget)),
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
      currentIdea: lessonAttempts.currentIdea,
      versionId: lessonPlanVersions.id,
      planTopic: lessonPlanVersions.topic,
      publication: lessonAttempts.publicationNumber,
      finishedAt: lessonAttempts.finishedAt,
      planAsWritten: lessonPlanVersions.markdown,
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
      reply: exchanges.reply,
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
    plan,
    planAsWritten: found.planAsWritten,
    idea,
    finished: found.finishedAt !== null,
    conversation,
    widgets: await widgetsSavedWith(found.id),
  };
}
