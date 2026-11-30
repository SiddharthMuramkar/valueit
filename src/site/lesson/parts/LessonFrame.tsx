import type { ReactNode } from "react";
import styles from "./LessonFrame.module.css";

/**
 * The Lesson screen's frame: a thin bar on top, the conversation on the left
 * (48%) and the Widget on a raised surface on the right (52%). The product is
 * landscape only, so when the frame itself is narrower than about 60rem it
 * stacks: the Widget first, the conversation beneath.
 */
export function LessonFrame({
  bar,
  conversation,
  widget,
}: {
  bar?: ReactNode;
  conversation: ReactNode;
  widget: ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <div className={styles.grid}>
        {bar ? <div className={styles.bar}>{bar}</div> : null}
        <div className={styles.conversation}>{conversation}</div>
        <div className={styles.widget}>{widget}</div>
      </div>
    </div>
  );
}
