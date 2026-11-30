import { cn } from "@/lib/utils";
import styles from "./Mark.module.css";

/**
 * The mark: two bars of one height with an equals sign between them, cash on
 * the left and equity on the right, the Course's first idea drawn flat. The
 * same drawing as src/app/icon.svg, on its 32 grid, with no background. It is
 * hidden from assistive technology: the wordmark beside it names it.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="4 6 22 22"
      aria-hidden="true"
      focusable="false"
      className={cn(styles.mark, className)}
    >
      <rect className={styles.cash} x="4" y="8" width="6" height="18" rx="1" />
      <rect className={styles.ink} x="14" y="14" width="4" height="2" />
      <rect className={styles.ink} x="14" y="18" width="4" height="2" />
      <rect
        className={styles.equity}
        x="20"
        y="8"
        width="6"
        height="18"
        rx="1"
      />
    </svg>
  );
}
