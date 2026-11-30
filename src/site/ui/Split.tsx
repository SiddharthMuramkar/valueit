import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Split.module.css";
import { StickyColumn } from "./StickyColumn";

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
  /**
   * In two columns, keep this column in view beside the other while the
   * other scrolls past: "text" beside its stage, or "second" beside a long
   * text. It sits at the start of the row and sticks only while it fits in
   * the window under the header.
   */
  sticky?: "text" | "second";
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
  sticky,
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
      <Column sticks={sticky === "text"} className={styles.text}>
        {children}
      </Column>
      <Column sticks={sticky === "second"} className={styles.second}>
        {second}
      </Column>
    </div>
  );
}

function Column({
  sticks,
  className,
  children,
}: {
  sticks: boolean;
  className: string;
  children: ReactNode;
}) {
  return sticks ? (
    <StickyColumn className={className}>{children}</StickyColumn>
  ) : (
    <div className={className}>{children}</div>
  );
}
