import type { ReactNode } from "react";
import styles from "./admin.module.css";

type Props = {
  /** The id of the heading that names the table, and so this region. */
  labelledBy: string;
  /** The table. */
  children: ReactNode;
};

/**
 * Where a table wider than the page scrolls sideways on its own, so the page
 * itself never does. It takes focus, so a keyboard can scroll it too, and it
 * is named by the table's heading.
 */
export function TableRegion({ labelledBy, children }: Props) {
  return (
    <section
      aria-labelledby={labelledBy}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a region that scrolls must take focus, or a keyboard cannot scroll it
      tabIndex={0}
      className={styles.region}
    >
      {children}
    </section>
  );
}
