import type { ReactNode } from "react";
import styles from "./Failed.module.css";
import { LessonButton } from "./LessonButton";
import { lessonWords } from "./words";

// When something fails it is the Lesson's fault, never the Student's: no
// red, no warning sign, and a way to try again.

/**
 * In the Widget pane, where a Widget could not be built: the dashed plan that
 * held its place while it was being built stays, so nothing moves the page,
 * with one sentence and "Try again" under it. With no plan to keep, a plain
 * dashed outline holds the place.
 */
export function FailedWidget({
  children,
  onRetry,
}: {
  /** The Widget's dashed plan, as the pane showed it while building. */
  children?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className={styles.failed}>
      <div className={styles.plan} data-plan="">
        {children ?? <div className={styles.outline} aria-hidden="true" />}
      </div>
      <p className={styles.sentence} role="status">
        {lessonWords.widgetFailed}
      </p>
      <LessonButton kind="tryAgain" onClick={onRetry} />
    </div>
  );
}

/**
 * In the conversation, where the Chatbot's reply would be: one quiet line
 * and "Ask again".
 */
export function FailedReply({ onAskAgain }: { onAskAgain?: () => void }) {
  return (
    <div className={styles.failed}>
      <p className={styles.line} role="status">
        {lessonWords.replyFailed}
      </p>
      <LessonButton kind="askAgain" onClick={onAskAgain} />
    </div>
  );
}
