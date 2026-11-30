import { notFound } from "next/navigation";
import { requireApproved } from "@/access/access";
import { whatTheStudentDid } from "@/lesson-attempts/exchange";
import { WithSources } from "@/lesson-screen/chatbot-pane";
import { ReplayedWidget } from "@/lesson-screen/widget-pane";
import { missingWidgetHistory, notesLabel } from "@/notes/note";
import { openNote } from "@/notes/notes";
import { StudentLine } from "@/notes/student-line";
import { LinkedHighlighting } from "@/widgets/linked-highlighting";
import { opened } from "@/widgets/widget-reply";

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
    // The replayed Widgets keep the live Lesson's Slate until it takes
    // Ledger's colours: src/styles/theme.css pins the page while this is on it.
    <main data-theme-pin="dark" className="mx-auto grid max-w-5xl gap-6 p-8">
      <a href="/notes" className="justify-self-end underline">
        {notesLabel}
      </a>
      <header>
        <a
          className="underline"
          href={`/${note.topic}/${note.lesson}${note.finishedAt ? `?attempt=${note.number}` : ""}`}
        >
          Lesson {note.lesson}: {note.title}
        </a>
        <h1 className="mt-2 text-2xl font-bold">{note.ideaTitle}</h1>
      </header>
      <LinkedHighlighting>
        <section aria-label={note.content.kind}>
          <h2 className="text-xl font-semibold">{note.content.kind}</h2>
          {content.kind === "Chatbot answer" && (
            <p className="whitespace-pre-wrap">
              <WithSources
                reply={content.reply}
                citations={content.citations ?? []}
              />
            </p>
          )}
          {content.kind === "Chatbot answer" && content.built === null && (
            <p>{missingWidgetHistory}</p>
          )}
          {content.kind === "What to keep" && (
            <ol className="list-decimal space-y-2 pl-6">
              {content.summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          )}
          {savedWidgets.map((saved) => {
            const widget = opened(saved);
            return (
              widget && (
                <ReplayedWidget key={widget.surfaceId} widget={widget} />
              )
            );
          })}
        </section>
      </LinkedHighlighting>
      <StudentLine id={id} line={note.line} />
      {note.conversation.length > 0 && (
        <details>
          <summary>Conversation from this idea</summary>
          {note.conversation.map(({ place, did, reply, citations, ended }) => (
            <div key={place} className="my-4 space-y-2">
              {did.kind !== "opened" && <p>You: {whatTheStudentDid(did)}</p>}
              <p className="whitespace-pre-wrap">
                Chatbot:{" "}
                {ended === "declined" ? (
                  <>
                    {did.correctionBeforeRefusal && (
                      <span className="block">
                        {did.correctionBeforeRefusal}
                      </span>
                    )}
                    Declined. {reply}
                  </>
                ) : (
                  <WithSources reply={reply} citations={citations} />
                )}
              </p>
            </div>
          ))}
        </details>
      )}
    </main>
  );
}
