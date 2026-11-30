import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./Table.module.css";

type Props = {
  /** Its rows: a <thead> of column headers, then a <tbody>. */
  children: ReactNode;
  /** From a 64rem page, keep the header row in view under the site's header. */
  stickyHead?: boolean;
  /** The id of the heading that names the table. */
  labelledBy?: string;
  className?: string;
};

/**
 * The look of a ledger's table (Privacy, admin): a small quiet header row
 * over a 1px rule, then rows ruled apart, their cells at the body size. The
 * page writes the rows and sizes the columns.
 */
export function Table({
  children,
  stickyHead = false,
  labelledBy,
  className,
}: Props) {
  return (
    <table
      aria-labelledby={labelledBy}
      className={cn(styles.table, stickyHead && styles.stickyHead, className)}
    >
      {children}
    </table>
  );
}
