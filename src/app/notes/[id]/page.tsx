import { notFound } from "next/navigation";
import { requireApproved } from "@/access/access";
import { StudentFrame } from "@/components/student-frame";
import { whatTheStudentDid } from "@/lesson-attempts/exchange";
import { WithSources } from "@/lesson-screen/chatbot-pane";
import { ReplayedWidget } from "@/lesson-screen/widget-pane";
import { missingWidgetHistory } from "@/notes/note";
import { openNote } from "@/notes/notes";
import { StudentLine } from "@/notes/student-line";
import { KeepList, NoteCard, Speech } from "@/site/lesson/parts";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { TextLink } from "@/site/ui/TextLink";
import { LinkedHighlighting } from "@/widgets/linked-highlighting";
import { opened } from "@/widgets/widget-reply";
import { SavedOn } from "../saved-on";
import styles from "./page.module.css";

/**
 * One Note in the site's frame: the idea it was saved from as the heading;
 * on the split line its Note card (docs/design-spec.md §8.7), with what it
 * kept, its Widgets played again, and the Student's own line; then the
 * conversation from that idea.
 */
export default async function NotePage({ params }: PageProps<"/notes/[id]">) {
  const student = await requireApproved();
  const { id } = await params;
  const note = await openNote(student, id);
  if (!note) notFound();
  const content = note.content;
  const savedWidgets =
    content.kind === "Widget"
      ? [content.widget]
      : content.kind === "Chatbot answer"
        ? (content.built ?? [])
        : [];
  return (
    <StudentFrame person={student}>
      <Section space="tight" labelledBy="note-title">
        <Split
          sticky="text"
          second={
            <div className={styles.note}>
              <LinkedHighlighting>
                <NoteCard
                  label={content.kind}
                  head={
                    <>
                      <TextLink
                        href={`/${note.topic}/${note.lesson}${note.finishedAt ? `?attempt=${note.number}` : ""}`}
                        className={styles.lesson}
                      >
                        Lesson {note.lesson}: {note.title}
                      </TextLink>
                      <span aria-hidden="true">·</span>
                      <SavedOn at={note.savedAt} />
                    </>
                  }
                  own={<StudentLine id={id} line={note.line} />}
                >
                  {content.kind === "Chatbot answer" && (
                    <Speech who="chatbot">
                      <p className={styles.reply}>
                        <WithSources
                          reply={content.reply}
                          citations={content.citations ?? []}
                        />
                      </p>
                    </Speech>
                  )}
                  {content.kind === "Chatbot answer" &&
                    content.built === null && (
                      <p className={styles.missing}>{missingWidgetHistory}</p>
                    )}
                  {content.kind === "What to keep" && (
                    <KeepList items={content.summary} level={2} />
                  )}
                  {savedWidgets.map((saved) => {
                    const widget = opened(saved);
                    return (
                      widget && (
                        <div key={widget.surfaceId} className={styles.widget}>
                          <ReplayedWidget widget={widget} />
                        </div>
                      )
                    );
                  })}
                </NoteCard>
              </LinkedHighlighting>
              {note.conversation.length > 0 && (
                <details className={styles.conversation}>
                  <summary className={styles.summary}>
                    Conversation from this idea
                  </summary>
                  <div className={styles.turns}>
                    {note.conversation.map(
                      ({ place, did, reply, citations, ended }) => (
                        <div key={place} className={styles.turn}>
                          {did.kind !== "opened" && (
                            <Speech who="student">
                              {whatTheStudentDid(did)}
                            </Speech>
                          )}
                          <Speech who="chatbot">
                            {ended === "declined" ? (
                              <>
                                {did.correctionBeforeRefusal && (
                                  <p>{did.correctionBeforeRefusal}</p>
                                )}
                                <p>Declined. {reply}</p>
                              </>
                            ) : (
                              <p className={styles.reply}>
                                <WithSources
                                  reply={reply}
                                  citations={citations}
                                />
                              </p>
                            )}
                          </Speech>
                        </div>
                      ),
                    )}
                  </div>
                </details>
              )}
            </div>
          }
        >
          <Heading level={1} size="headline" id="note-title">
            {note.ideaTitle}
          </Heading>
        </Split>
      </Section>
    </StudentFrame>
  );
}
