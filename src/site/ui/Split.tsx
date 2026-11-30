import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Split.module.css";

type Props = {
  /** The text column, on the left. */
  children: ReactNode;
  /** The second column, starting exactly on the split line. */
  second: ReactNode;
  /** In one column, show the second column above the text. */
  stageFirst?: boolean;
  /** In two columns, let the second column run on to the page's right edge (the Home hero). */
  bleed?: boolean;
  /** How the two columns sit against each other in two columns. */
  align?: "start" | "end" | "stretch";
  className?: string;
};

/**
 * A row of a section: text on the left, the second column from the split
 * line. Below a 64rem page it stacks into one column. Sits inside a
 * Container (a Section gives it one).
 */
export function Split({
  children,
  second,
  stageFirst = false,
  bleed = false,
  align = "start",
  className,
}: Props) {
  return (
    <div
      className={cn(
        styles.split,
        styles[align],
        stageFirst && styles.stageFirst,
        bleed && styles.bleed,
        className,
      )}
    >
      <div className={styles.text}>{children}</div>
      <div className={styles.second}>{second}</div>
    </div>
  );
}
