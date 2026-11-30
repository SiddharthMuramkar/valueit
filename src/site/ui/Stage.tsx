import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Stage.module.css";

type Props = {
  /** The Widget. */
  children: ReactNode;
  /** The Widget's title, in Inter at the figure size. */
  title?: ReactNode;
  /** The title's outline level; without one the title is a paragraph. */
  titleLevel?: 2 | 3 | 4;
  /** An id for the title, for a Widget that names itself by it. */
  titleId?: string;
  /** Beside the title, on its baseline: what the head needs besides a tag and Reset. */
  slot?: ReactNode;
  /** The stage's tag ("Sample", "Recording"), at the right of its head. */
  tag?: ReactNode;
  /** Reset, a quiet compact button after the tag: its words, and what it does. */
  reset?: { label: ReactNode; onReset: () => void };
  className?: string;
};

/**
 * The raised surface a playable Widget sits on: the only raised panel on the
 * site, never behind text. Fills its column; a container named "stage", so
 * a Widget can size itself in cqi. Focus rings inside it are ink. Its head
 * puts the title on the left and the tag and Reset on the right.
 */
export function Stage({
  children,
  title,
  titleLevel,
  titleId,
  slot,
  tag,
  reset,
  className,
}: Props) {
  const Title = titleLevel === undefined ? "p" : (`h${titleLevel}` as const);
  const hasEnd = tag !== undefined || reset !== undefined;
  const hasHead = title !== undefined || slot !== undefined || hasEnd;
  return (
    <div data-stage="" className={cn(styles.stage, className)}>
      {hasHead && (
        <div className={styles.head}>
          {title !== undefined && (
            <Title id={titleId} className={styles.title}>
              {title}
            </Title>
          )}
          {slot !== undefined && <div className={styles.slot}>{slot}</div>}
          {hasEnd && (
            <div className={styles.end}>
              {tag}
              {reset !== undefined && (
                <button
                  type="button"
                  className={styles.reset}
                  onClick={reset.onReset}
                >
                  {reset.label}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
