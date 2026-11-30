import styles from "./Failed.module.css";
import { LessonButton } from "./LessonButton";
import { lessonWords } from "./words";

// When something fails it is the Lesson's fault, never the Student's: no
// red, no warning sign, and a way to try again.

/**
 * In the Widget pane, where a Widget could not be built: its dashed plan
 * stays, with one sentence and "Try again" under it.
 */
export function FailedWidget({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className={styles.failed}>
      <div className={styles.plan} data-plan="" aria-hidden="true" />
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
