"use client";

import { useRef } from "react";
import type { MovedBy } from "../types";
import { useCount } from "./useCount";

export type CountProps = {
  value: number;
  /** Who moved it last: the Chatbot's moves count, the rest are at once. */
  by: MovedBy | null;
  /** How the figure is written: formatAmount, formatIn… */
  format: (n: number) => string;
  className?: string;
};

/**
 * A figure in a Widget that counts from its old value to its new one when
 * the Chatbot moves it. It writes into the one text node React made, so
 * React and the count never disagree, and it always ends on React's text.
 */
export function Count({ value, by, format, className }: CountProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useCount(value, by, (shown, done) => {
    const node = ref.current?.firstChild;
    if (node?.nodeType === Node.TEXT_NODE) {
      node.nodeValue = format(done ? value : Math.round(shown));
    }
  });
  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}
