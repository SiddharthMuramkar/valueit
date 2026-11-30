import { and, eq, lte } from "drizzle-orm";
import type { Person } from "@/access/access";
import { aiServicesFor } from "@/ai-services/ai-services";
import { database, type Transaction } from "@/db/database";
import { studentNotes } from "@/db/schema";
import type { Exchange } from "@/lesson-attempts/exchange";

/** Only private context that predates the current attempt is eligible. */
export async function noteForLesson(student: Person, startedAt: Date) {
  const [saved] = await database()
    .select({ note: studentNotes.note })
    .from(studentNotes)
    .where(
      and(
        eq(studentNotes.studentId, student.id),
        lte(studentNotes.finishedAt, startedAt),
      ),
    );
  return saved?.note;
}

/** The finish and the new note become visible together. */
export async function updateStudentNote(
  db: Transaction,
  student: Person,
  conversation: Exchange[],
  finishedAt: Date,
) {
  const [previous] = await db
    .select({ note: studentNotes.note })
    .from(studentNotes)
    .where(eq(studentNotes.studentId, student.id));
  const note = await aiServicesFor(student).writeStudentNote({
    previousTeachingNote: previous?.note ?? null,
    conversation,
  });
  if (!note) return;
  await db
    .insert(studentNotes)
    .values({ studentId: student.id, note, finishedAt })
    .onConflictDoUpdate({
      target: studentNotes.studentId,
      set: { note, finishedAt },
    });
}
