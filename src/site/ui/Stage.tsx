import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Stage.module.css";

type Props = {
  /** The Widget. */
  children: ReactNode;
  /** The Widget's title, at the title step in ink. */
  title?: ReactNode;
  /** The title's outline level; without one the title is a paragraph. */
  titleLevel?: 2 | 3 | 4;
  /** An id for the title, for a Widget that names itself by it. */
  titleId?: string;
  /** Beside the title, on its baseline: a sample label, a Reset button. */
  slot?: ReactNode;
  className?: string;
};

/**
 * The raised surface a playable Widget sits on: the only raised panel on the
 * site, never behind text. Fills its column; a container named "stage", so
 * a Widget can size itself in cqi. Focus rings inside it are ink.
 */
export function Stage({
  children,
  title,
  titleLevel,
  titleId,
  slot,
  className,
}: Props) {
  const Title = titleLevel === undefined ? "p" : (`h${titleLevel}` as const);
  const hasHead = title !== undefined || slot !== undefined;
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
        </div>
      )}
      {children}
    </div>
  );
}
