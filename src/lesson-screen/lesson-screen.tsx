import Link from "next/link";
import { takeLessonAgain } from "@/app/accounting-101/[lesson]/take-again";
import { Button } from "@/components/ui/button";
import { accounting101 } from "@/course/accounting-101";
import {
  type Attempt,
  hasOpenedIdea,
  testIntuitionOn,
} from "@/lesson-attempts/lesson-attempts";
import { notesLabel } from "@/notes/note";
import { widgetsOnScreen } from "@/widgets/saved-widgets";
import { ChatbotPane } from "./chatbot-pane";
import { TestIntuition } from "./test-intuition";
import { WidgetPane, WidgetStage } from "./widget-pane";

/**
 * The Lesson screen: the Chatbot on the left, the Widget on the right, with
 * the idea's Test intuition beneath the Widget. The screen itself never
 * scrolls. The conversation does, and the Widget pane only when the Widget
 * and its Test intuition cannot both fit. Once the Student reaches "What to
 * keep", the Lesson is finished and the screen shows the Plan's summary.
 */
export function LessonScreen({
  lesson,
  attempt,
  archived = false,
}: {
  lesson: number;
  attempt: Attempt;
  archived?: boolean;
}) {
  const { idea, plan, finished } = attempt;
  const topicAddress = `/${accounting101.slug}`;
  const lessonAddress = `${topicAddress}/${lesson}`;
  const visible = widgetsOnScreen(attempt.widgets);
  const shownIds = new Set(visible.map((w) => w.surfaceId));
  const testIntuition = testIntuitionOn(attempt);

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
      <header className="flex items-baseline gap-6 border-b border-border px-8 py-3 text-sm">
        <Link
          href={topicAddress}
          className="text-muted-foreground underline-offset-4 hover:underline"
        >
          ← {accounting101.name}
        </Link>
        <h1 className="font-semibold">
          Lesson {lesson}: {plan.title}
        </h1>

        {archived ? (
          <Link className="underline" href={lessonAddress}>
            Current attempt
          </Link>
        ) : (
          <>
            {attempt.number > 1 && (
              <details className="relative">
                <summary className="cursor-pointer">Earlier attempts</summary>
                <nav
                  aria-label="Earlier attempts"
                  className="absolute z-10 grid gap-2 rounded-md border border-border bg-card p-3 whitespace-nowrap"
                >
                  {Array.from(
                    { length: attempt.number - 1 },
                    (_item, index) => (
                      <Link
                        // biome-ignore lint/suspicious/noArrayIndexKey: each number permanently identifies one Lesson attempt
                        key={index + 1}
                        className="underline"
                        href={`${lessonAddress}?attempt=${index + 1}`}
                      >
                        Attempt {index + 1}
                      </Link>
                    ),
                  )}
                </nav>
              </details>
            )}
            {finished && (
              <form action={takeLessonAgain.bind(null, lesson, attempt.number)}>
                <Button type="submit" variant="outline">
                  Take again
                </Button>
              </form>
            )}
          </>
        )}
        <a href="/notes" className="ml-auto underline">
          {notesLabel}
        </a>
      </header>
      {/* Going on starts the screen afresh, on the next idea or on What to keep. */}
      <main
        key={`${attempt.id}/${finished ? "finished" : idea.number}/${archived}`}
        className="grid min-h-0 grid-cols-[48%_52%]"
      >
        <WidgetStage
          saved={visible}
          replayOnly={archived}
          amountsAddress={`${lessonAddress}/amounts`}
          attemptNumber={attempt.number}
        >
          <section aria-label="Chatbot" className="flex min-h-0 flex-col">
            <div className="flex flex-col gap-1 px-8 pt-6 pb-2">
              <p className="text-sm text-muted-foreground">
                {finished
                  ? "Lesson finished"
                  : `Idea ${idea.number} of ${plan.ideas.length}`}
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-balance">
                {finished ? "What to keep" : idea.title}
              </h2>
            </div>
            {finished && attempt.corrections.length > 0 && (
              <section
                aria-label="Lesson Plan corrections"
                className="px-8 py-3"
              >
                <h3 className="font-semibold">Correction to this Lesson</h3>
                {attempt.corrections.map(({ number, sentence }) => (
                  <p key={number}>{sentence}</p>
                ))}
              </section>
            )}
            <ChatbotPane
              attemptId={attempt.id}
              archived={archived}
              attemptNumber={attempt.number}
              turnAddress={`${lessonAddress}/turn`}
              saved={attempt.conversation}
              toOpen={!finished && !hasOpenedIdea(attempt)}
              idea={{
                number: idea.number,
                ...(idea.testIntuition && {
                  testIntuition: idea.testIntuition,
                }),
              }}
              goOnAddress={`${lessonAddress}/go-on`}
              {...(finished && { whatToKeep: plan.whatToKeep })}
            />
          </section>
          <section
            aria-label="Widget"
            className="flex min-h-0 flex-col overflow-x-hidden overflow-y-auto border-l border-border bg-card"
          >
            <WidgetPane attemptId={attempt.id} idea={idea.number} />
            {finished &&
              attempt.widgets
                .filter((w) => !shownIds.has(w.surfaceId))
                .map((widget, index) => (
                  <details key={widget.surfaceId} className="mx-6 py-2">
                    <summary className="cursor-pointer">
                      Earlier Widget {index + 1}
                    </summary>
                    <WidgetStage
                      saved={[widget]}
                      replayOnly
                      attemptNumber={attempt.number}
                      amountsAddress={`${lessonAddress}/amounts`}
                    >
                      <WidgetPane attemptId={attempt.id} idea={idea.number} />
                    </WidgetStage>
                  </details>
                ))}
            {testIntuition && (
              <TestIntuition
                versionId={attempt.versionId}
                number={testIntuition.asked.number}
                question={testIntuition.asked.question}
                // Which answer is right never leaves the server before a pick.
                answers={testIntuition.asked.answers.map(
                  ({ letter, text }) => ({ letter, text }),
                )}
                picked={testIntuition.picks}
                opened={hasOpenedIdea(attempt)}
              />
            )}
          </section>
        </WidgetStage>
      </main>
    </div>
  );
}
