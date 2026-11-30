import Link from "next/link";
import { accounting101 } from "@/course/accounting-101";
import { type Attempt, hasOpenedIdea } from "@/lesson-attempts/lesson-attempts";
import { widgetsOnScreen } from "@/widgets/saved-widgets";
import { ChatbotPane } from "./chatbot-pane";
import { WidgetPane, WidgetStage } from "./widget-pane";

/**
 * The Lesson screen: the Chatbot on the left, the Widget on the right. The
 * screen itself never scrolls. Only the conversation does.
 */
export function LessonScreen({
  lesson,
  attempt,
}: {
  lesson: number;
  attempt: Attempt;
}) {
  const { idea, plan } = attempt;
  const topicAddress = `/${accounting101.slug}`;
  const lessonAddress = `${topicAddress}/${lesson}`;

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
      <main className="grid min-h-0 grid-cols-[48%_52%]">
        <WidgetStage
          saved={widgetsOnScreen(attempt.widgets)[0]}
          amountsAddress={`${lessonAddress}/amounts`}
        >
          <section aria-label="Chatbot" className="flex min-h-0 flex-col">
            <div className="flex flex-col gap-1 px-8 pt-6 pb-2">
              <p className="text-sm text-muted-foreground">
                Idea {idea.number} of {plan.ideas.length}
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-balance">
                {idea.title}
              </h2>
            </div>
            <ChatbotPane
              turnAddress={`${lessonAddress}/turn`}
              saved={attempt.conversation}
              toOpen={!hasOpenedIdea(attempt)}
            />
          </section>
          <section
            aria-label="Widget"
            className="flex min-h-0 flex-col overflow-hidden border-l border-border bg-card"
          >
            <WidgetPane />
          </section>
        </WidgetStage>
      </main>
    </div>
  );
}
