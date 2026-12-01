import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./RuledRows.module.css";

export type RuledRow = {
  key: string;
  /** What the row is: a label, a Lesson's title. */
  label: ReactNode;
  /** On the right edge, in tabular figures: an amount, a time, a state. */
  value?: ReactNode;
  /** Before the label, right-aligned in 3ch: a Lesson's number. */
  number?: ReactNode;
  /** Under the label and value, across the whole row ("ol" and "ul" only). */
  below?: ReactNode;
};

type Props = {
  rows: readonly RuledRow[];
  /** "dl" pairs each label with its value; "ol" and "ul" make a list. */
  as?: "dl" | "ol" | "ul";
  size?: "ui" | "body";
  /** "regular" rows are at least 44px tall; "tall" ones 56px. */
  height?: "regular" | "tall";
  /** The value's ink; the number is always quiet. */
  valueTone?: "ink" | "quiet";
  /** Hairlines go between rows; these add one above the first or below the last. */
  ruleAbove?: boolean;
  ruleBelow?: boolean;
  /** The id of the heading that names the rows. */
  labelledBy?: string;
  /** The rows' name, where no heading names them. */
  label?: string;
  className?: string;
};

/**
 * Rows with hairlines between, each a label and a figure or state on one
 * right edge: a short table, a ledger, a colophon, the list of Lessons.
 */
export function RuledRows({
  rows,
  as = "dl",
  size = "ui",
  height = "regular",
  valueTone = "ink",
  ruleAbove = false,
  ruleBelow = false,
  labelledBy,
  label,
  className,
}: Props) {
  const List = as;
  const Row = as === "dl" ? "div" : "li";
  const Label = as === "dl" ? "dt" : "span";
  const Value = as === "dl" ? "dd" : "span";
  return (
    <List
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn(
        styles.rows,
        styles[size],
        styles[height],
        valueTone === "quiet" && styles.quietValues,
        ruleAbove && styles.ruleAbove,
        ruleBelow && styles.ruleBelow,
        className,
      )}
    >
      {rows.map((row) => (
        <Row key={row.key} className={styles.row}>
          <Label className={styles.label}>
            {row.number !== undefined && (
              <span className={styles.number}>{row.number}</span>
            )}
            <span>{row.label}</span>
          </Label>
          {row.value !== undefined && (
            <Value className={styles.value}>{row.value}</Value>
          )}
          {row.below !== undefined && as !== "dl" && (
            <div className={styles.below}>{row.below}</div>
          )}
        </Row>
      ))}
    </List>
  );
}
