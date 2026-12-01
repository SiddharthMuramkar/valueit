import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Frame.module.css";

type Props = {
  /** The left pane, on canvas: the words. */
  children: ReactNode;
  /** The right pane, raised, from the split line: the Widget. */
  stage: ReactNode;
  /** The sunken 40px strip across the top: its left and right ends. */
  stripStart?: ReactNode;
  stripEnd?: ReactNode;
  /** Keep the strip under the header while the frame is in view. */
  stickyStrip?: boolean;
  /** In one column, show the raised pane above the words, as the Lesson screen's frame does. */
  stageFirst?: boolean;
  className?: string;
};

/**
 * A frame from gutter to gutter, radius 16: an optional sunken strip, then
 * the words on canvas and the Widget raised from the split line (about
 * 48/52). Below a 64rem page the panes stack, words first, or with
 * stageFirst the Widget first.
 */
export function Frame({
  children,
  stage,
  stripStart,
  stripEnd,
  stickyStrip = false,
  stageFirst = false,
  className,
}: Props) {
  const hasStrip = stripStart !== undefined || stripEnd !== undefined;
  return (
    <div
      className={cn(
        styles.frame,
        hasStrip && styles.withStrip,
        stageFirst && styles.stageFirst,
        className,
      )}
    >
      {hasStrip && (
        <div className={cn(styles.strip, stickyStrip && styles.sticky)}>
          <div>{stripStart}</div>
          <div className={styles.stripEnd}>{stripEnd}</div>
        </div>
      )}
      <div className={styles.text}>{children}</div>
      <div data-stage="" className={styles.stage}>
        {stage}
      </div>
    </div>
  );
}
