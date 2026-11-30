import styles from "./ThinkingBars.module.css";

/**
 * The thinking mark: a small stack being built, which is what the Chatbot is
 * doing. Three flat bars, widest at the bottom. Moving, they appear one by one
 * from the bottom and clear; still, all three stand. Screen readers skip it:
 * the words beside it speak.
 */
export function ThinkingBars({ moving = false }: { moving?: boolean }) {
  return (
    <span
      className={styles.bars}
      data-thinking=""
      data-moving={moving || undefined}
      aria-hidden="true"
    >
      <span className={styles.bar} />
      <span className={styles.bar} />
      <span className={styles.bar} />
    </span>
  );
}
