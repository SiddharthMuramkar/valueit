import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./ResultSentence.module.css";

type Props = {
  /** What the Widget shows now; put the visitor's change in <strong> (640). */
  children: ReactNode;
  /** The lines kept free, so the page never jumps as the words change. */
  lines?: number;
  id?: string;
  className?: string;
};

/**
 * The sentence that says what a Widget shows, at the lead size in ink. A
 * status region, so a screen reader hears it each time it changes.
 */
export function ResultSentence({ children, lines = 2, id, className }: Props) {
  return (
    <p
      id={id}
      role="status"
      className={cn(styles.sentence, className)}
      style={{ "--lines": lines } as CSSProperties}
    >
      {children}
    </p>
  );
}
