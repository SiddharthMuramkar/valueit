import { requireApproved } from "@/access/access";
import { notesLabel } from "@/notes/note";
import { notesOf } from "@/notes/notes";

export default async function NotesPage() {
  const student = await requireApproved();
  const saved = await notesOf(student);
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-3xl font-bold">{notesLabel}</h1>
      {saved.length ? (
        <ul className="space-y-4">
          {saved.map((note) => (
            <li key={note.id}>
              <a href={`/notes/${note.id}`} className="underline">
                {note.kind} · Lesson {note.lesson}, idea {note.idea}
                {(note.line || note.excerpt) && (
                  <span className="block">{note.line || note.excerpt}</span>
                )}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>You haven’t saved anything yet.</p>
      )}
    </main>
  );
}
