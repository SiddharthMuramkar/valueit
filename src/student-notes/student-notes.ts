import { eq, lt } from "drizzle-orm";
import type { Person } from "@/access/access";
import { aiServicesFor } from "@/ai-services/ai-services";
import { database } from "@/db/database";
import { studentNotes } from "@/db/schema";
import type { Exchange } from "@/lesson-attempts/exchange";

export async function studentNote(student: Person) {
  const [saved] = await database()
    .select()
    .from(studentNotes)
    .where(eq(studentNotes.studentId, student.id));
  return saved;
}

/** Called by the one request that has just finished this attempt. */
export async function updateStudentNote(
  student: Person,
  conversation: Exchange[],
  finishedAt: Date,
) {
  const previous = await studentNote(student);
  const note = await aiServicesFor(student).writeStudentNote({
    previous: previous?.note ?? null,
    conversation,
  });
  if (!note) return;
  await database()
    .insert(studentNotes)
    .values({ studentId: student.id, note, finishedAt })
    .onConflictDoUpdate({
      target: studentNotes.studentId,
      set: { note, finishedAt },
      // A slower call from an earlier finish cannot overwrite a later note.
      setWhere: lt(studentNotes.finishedAt, finishedAt),
    });
}
