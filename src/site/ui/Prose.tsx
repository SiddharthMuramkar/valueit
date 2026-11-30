import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Prose.module.css";

type Props = {
  children: ReactNode;
  /** "body" for reading, at the prose size; "lead" for the sentence under a page's h1. */
  size?: "body" | "lead";
  /** Quiet ink, for text that stands beside the main thing. */
  quiet?: boolean;
  className?: string;
};

/** Running text, in the serif, kept to a reading measure: about 68 characters a line. */
export function Prose({
  children,
  size = "body",
  quiet = false,
  className,
}: Props) {
  return (
    <div
      className={cn(
        styles.prose,
        styles[size],
        quiet && styles.quiet,
        className,
      )}
    >
      {children}
    </div>
  );
}
