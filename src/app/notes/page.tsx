import { requireApproved } from "@/access/access";
import { StudentFrame } from "@/components/student-frame";
import { notesLabel } from "@/notes/note";
import { notesOf } from "@/notes/notes";
import { NoteCard } from "@/site/lesson/parts";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { Tag } from "@/site/ui/Tag";
import styles from "./page.module.css";
import { SavedOn } from "./saved-on";

/**
 * A Student's Notes, newest first, in the site's frame: each a Note card
 * (docs/design-spec.md §8.7) that leads to its Note, on the split line
 * beside the heading.
 */
export default async function NotesPage() {
  const student = await requireApproved();
  const saved = await notesOf(student);
  return (
    <StudentFrame person={student}>
      <Section space="tight" labelledBy="notes-title">
        <Split
          sticky="text"
          second={
            saved.length ? (
              <ul className={styles.notes}>
                {saved.map((note) => (
                  <li key={note.id}>
                    <NoteCard
                      href={`/notes/${note.id}`}
                      head={
                        <>
                          <Tag>{note.kind}</Tag>
                          <span>
                            Lesson {note.lesson}, idea {note.idea}
                          </span>
                          <span aria-hidden="true">·</span>
                          <SavedOn at={note.savedAt} />
                        </>
                      }
                      sentences={
                        note.excerpt ? <p>{note.excerpt}</p> : undefined
                      }
                      own={note.line || undefined}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Prose quiet>
                <p>You haven’t saved anything yet.</p>
              </Prose>
            )
          }
        >
          <Heading level={1} size="headline" id="notes-title">
            {notesLabel}
          </Heading>
        </Split>
      </Section>
    </StudentFrame>
  );
}
