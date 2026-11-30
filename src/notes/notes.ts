import { isDeepStrictEqual } from "node:util";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Person } from "@/access/access";
import { database } from "@/db/database";
import {
  exchanges,
  lessonAttempts,
  lessonPlanVersions,
  notes,
  widgets,
} from "@/db/schema";
import { readPlan } from "@/lesson-plans/published-plans";
import { keptTo } from "@/widgets/amounts";
import { opened, widgetsFromEarlierReply } from "@/widgets/widget-reply";
import type { NoteContent } from "./note";

const widgetSource = z.object({
  kind: z.literal("Widget"),
  surfaceId: z.string(),
  messages: z.array(z.unknown()),
  amounts: z.record(z.number().finite()),
});
export const noteRequest = z.object({
  attemptId: z.string().uuid(),
  source: z.discriminatedUnion("kind", [
    widgetSource,
    z.object({ kind: z.literal("What to keep") }),
    z.object({
      kind: z.literal("Chatbot answer"),
      place: z.number().int().positive(),
    }),
  ]),
});

export async function saveNote(
  student: Person,
  { attemptId, source }: z.infer<typeof noteRequest>,
) {
  const db = database();
  const [attempt] = await db
    .select({
      idea: lessonAttempts.currentIdea,
      finishedAt: lessonAttempts.finishedAt,
      planId: lessonAttempts.planVersionId,
    })
    .from(lessonAttempts)
    .where(
      and(
        eq(lessonAttempts.id, attemptId),
        eq(lessonAttempts.studentId, student.id),
      ),
    );
  if (!attempt) return;
  if (source.kind === "What to keep") {
    if (!attempt.finishedAt) return;
    const [version] = await db
      .select({ markdown: lessonPlanVersions.markdown })
      .from(lessonPlanVersions)
      .where(eq(lessonPlanVersions.id, attempt.planId));
    return insertNote(attemptId, attempt.idea, {
      kind: "What to keep",
      summary: readPlan(version.markdown).whatToKeep,
    });
  }
  if (source.kind === "Chatbot answer") {
    const [answer] = await db
      .select({
        idea: exchanges.idea,
        reply: exchanges.reply,
        built: exchanges.builtWidgets,
        asWritten: exchanges.replyAsWritten,
      })
      .from(exchanges)
      .where(
        and(
          eq(exchanges.attemptId, attemptId),
          eq(exchanges.place, source.place),
        ),
      );
    if (!answer) return;
    const built = answer.built ?? widgetsFromEarlierReply(answer.asWritten);
    return insertNote(attemptId, answer.idea, {
      kind: "Chatbot answer",
      reply: answer.reply,
      built,
    });
  }
  const [row] = await db
    .select()
    .from(widgets)
    .where(
      and(
        eq(widgets.attemptId, attemptId),
        eq(widgets.surfaceId, source.surfaceId),
      ),
    );
  const widget = row && opened(row);
  // A stale tab may still show an earlier Widget built under the same id.
  if (!widget || !isDeepStrictEqual(widget.messages, source.messages)) return;
  const content: NoteContent = {
    kind: "Widget",
    widget: {
      surfaceId: row.surfaceId,
      messages: row.messages,
      amounts: { ...row.amounts, ...keptTo(widget.messages, source.amounts) },
    },
  };
  return insertNote(attemptId, attempt.idea, content);
}

async function insertNote(
  attemptId: string,
  idea: number,
  content: NoteContent,
) {
  const [saved] = await database()
    .insert(notes)
    .values({ attemptId, idea, content })
    .returning({ id: notes.id });
  return saved.id;
}

export function notesOf(student: Person) {
  return database()
    .select({
      id: notes.id,
      line: notes.line,
      idea: notes.idea,
      excerpt: sql<string | null>`left(${notes.content}->>'reply', 100)`,
      lesson: lessonAttempts.lesson,
      kind: sql<NoteContent["kind"]>`${notes.content}->>'kind'`,
    })
    .from(notes)
    .innerJoin(lessonAttempts, eq(lessonAttempts.id, notes.attemptId))
    .where(eq(lessonAttempts.studentId, student.id))
    .orderBy(desc(notes.savedAt), desc(notes.id));
}

export async function openNote(student: Person, id: string) {
  if (!z.string().uuid().safeParse(id).success) return;
  const db = database();
  const [note] = await db
    .select({
      idea: notes.idea,
      content: notes.content,
      line: notes.line,
      attemptId: notes.attemptId,
      topic: lessonAttempts.topic,
      lesson: lessonAttempts.lesson,
      markdown: lessonPlanVersions.markdown,
    })
    .from(notes)
    .innerJoin(lessonAttempts, eq(lessonAttempts.id, notes.attemptId))
    .innerJoin(
      lessonPlanVersions,
      eq(lessonPlanVersions.id, lessonAttempts.planVersionId),
    )
    .where(and(eq(notes.id, id), eq(lessonAttempts.studentId, student.id)));
  if (!note) return;
  const plan = readPlan(note.markdown);
  const conversation = await db
    .select({
      place: exchanges.place,
      did: exchanges.did,
      reply: exchanges.reply,
    })
    .from(exchanges)
    .where(
      and(
        eq(exchanges.attemptId, note.attemptId),
        eq(exchanges.idea, note.idea),
      ),
    )
    .orderBy(asc(exchanges.place));
  return {
    ...note,
    title: plan.title,
    ideaTitle: plan.ideas.find((idea) => idea.number === note.idea)?.title,
    conversation,
  };
}

/** The ownership condition is part of the write, including when two Students have the Note address. */
export async function keepLine(student: Person, id: string, line: string) {
  const db = database();
  const [updated] = await db
    .update(notes)
    .set({ line })
    .where(
      and(
        eq(notes.id, id),
        inArray(
          notes.attemptId,
          db
            .select({ id: lessonAttempts.id })
            .from(lessonAttempts)
            .where(eq(lessonAttempts.studentId, student.id)),
        ),
      ),
    )
    .returning({ id: notes.id });
  return !!updated;
}
