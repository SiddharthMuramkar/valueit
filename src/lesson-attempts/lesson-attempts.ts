// Lesson attempts: one Student's run through one Lesson. Code holds where the
// Student is and what was said. The Chatbot is told, and does not decide.
//
// Every function here takes the Student and reads only that Student's records,
// so no request can reach another Student's conversation.

import { and, asc, eq } from "drizzle-orm";
import type { Person } from "@/access/access";
import { accounting101 } from "@/course/accounting-101";
import { database } from "@/db/database";
import { exchanges, lessonAttempts, lessonPlanVersions } from "@/db/schema";
import { latestPlanVersion, readPlan } from "@/lesson-plans/published-plans";
import type { Idea, LessonPlan } from "@/lesson-plans/read-lesson-plan";
import type { AmountsOnScreen, SavedWidget } from "@/widgets/amounts";
import {
  saveAmountSet,
  saveAmountsLeft,
  saveBuilt,
  widgetsSavedWith,
} from "@/widgets/saved-widgets";
import type { Exchange } from "./exchange";

const topic = accounting101.slug;

export type Attempt = {
  id: string;
  /** The Topic and the Lesson it is an attempt at. */
  topic: string;
  lesson: number;
  /** The Plan version the attempt started on, and stays on. */
  plan: LessonPlan;
  /** That Plan as written. */
  planAsWritten: string;
  /** The version of the course material that Plan rests on. */
  materialVersionId: string | null;
  /** The idea the Student is on. */
  idea: Idea;
  /** Every turn that has ended, oldest first. */
  conversation: Exchange[];
  /** The Widgets saved with it that pass the check as they open, oldest first. */
  widgets: SavedWidget[];
};

/**
 * Lesson 1 is open to every approved Student. Each later Lesson opens when the
 * one before is finished, and nothing finishes a Lesson yet.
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
  return conversation.some(
    (exchange) =>
      exchange.idea === idea.number && exchange.did.kind === "opened",
  );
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
  {
    did,
    ended,
    reply,
    citations,
    amountsSet,
    replyAsWritten,
    given,
    built,
  }: EndedTurn,
): Promise<Exchange | undefined> {
  const exchange = {
    idea: attempt.idea.number,
    did,
    ended,
    reply,
    citations,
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
      topic: lessonAttempts.topic,
      lesson: lessonAttempts.lesson,
      currentIdea: lessonAttempts.currentIdea,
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
      citations: exchanges.citations,
      amountsSet: exchanges.amountsSet,
    })
    .from(exchanges)
    .where(eq(exchanges.attemptId, found.id))
    .orderBy(asc(exchanges.place));
  return {
    id: found.id,
    topic: found.topic,
    lesson: found.lesson,
    plan,
    planAsWritten: found.planAsWritten,
    materialVersionId: found.materialVersionId,
    idea,
    conversation,
    widgets: await widgetsSavedWith(found.id),
  };
}
