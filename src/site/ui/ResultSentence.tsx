"use client";

import {
  type CSSProperties,
  Fragment,
  isValidElement,
  type ReactNode,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import styles from "./ResultSentence.module.css";

type Props = {
  /** What the Widget shows now; put the visitor's change in <strong>. */
  children: ReactNode;
  /** The lines kept free, so the page never jumps as the words change. */
  lines?: number;
  id?: string;
  className?: string;
};

/** The words a sentence says, to tell it from the one before. */
function wordsOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(wordsOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return wordsOf(node.props.children);
  }
  return "";
}

/**
 * The line that answers: what the Widget shows now, in the serif. A status
 * region, so a screen reader hears it each time it changes; and each time it
 * changes, its changed amounts (in <strong>) are new, so they take a wash
 * that fades.
 */
export function ResultSentence({ children, lines = 2, id, className }: Props) {
  const said = wordsOf(children);
  const [shown, setShown] = useState({ said, changes: 0 });
  if (shown.said !== said) setShown({ said, changes: shown.changes + 1 });
  return (
    <p
      id={id}
      role="status"
      className={cn(styles.sentence, className)}
      data-changed={shown.changes > 0 || undefined}
      style={{ "--lines": lines } as CSSProperties}
    >
      <Fragment key={shown.changes}>{children}</Fragment>
    </p>
  );
}
