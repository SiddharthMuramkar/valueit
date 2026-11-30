import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Prose.module.css";

type Props = {
  children: ReactNode;
  /** "body" for reading; "lead" for the larger opening paragraph of a page. */
  size?: "body" | "lead";
  /** Quiet ink, for text that stands beside the main thing. */
  quiet?: boolean;
  className?: string;
};

/** Running text kept to a reading measure, about 60 characters a line. */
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
