import Link from "next/link";
import { accounting101 } from "@/course/accounting-101";
import {
  type Attempt,
  hasOpenedIdea,
  testIntuitionOn,
} from "@/lesson-attempts/lesson-attempts";
import { onScreen } from "@/widgets/saved-widgets";
import { ChatbotPane } from "./chatbot-pane";
import { TestIntuition } from "./test-intuition";
import { WidgetPane, WidgetStage } from "./widget-pane";

/**
 * The Lesson screen: the Chatbot on the left, the Widget on the right, with
 * the idea's Test intuition beneath the Widget. The screen itself never
 * scrolls. Only the conversation does. Once the Student reaches "What to
 * keep", the Lesson is finished and the screen shows the Plan's summary.
 */
export function LessonScreen({
  lesson,
  attempt,
}: {
  lesson: number;
  attempt: Attempt;
}) {
  const { idea, plan, finished } = attempt;
  const topicAddress = `/${accounting101.slug}`;
  const lessonAddress = `${topicAddress}/${lesson}`;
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
      </header>
      {/* Going on starts the screen afresh, on the next idea or on What to keep. */}
      <main
        key={finished ? "what to keep" : `idea ${idea.number}`}
        className="grid min-h-0 grid-cols-[48%_52%]"
      >
        <WidgetStage
          saved={onScreen(attempt.widgets)[0]}
          amountsAddress={`${lessonAddress}/amounts`}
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
              turnAddress={`${lessonAddress}/turn`}
              saved={attempt.conversation}
              toOpen={!hasOpenedIdea(attempt)}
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
            <WidgetPane />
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
