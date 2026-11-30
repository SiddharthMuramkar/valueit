import { Count } from "../motion/Count";
import { formatIn } from "../sums/format";
import type { LedgerGroup, MovedBy, Unit } from "../types";
import styles from "./Ledger.module.css";

export type LedgerProps = {
  groups: readonly LedgerGroup[];
  unit: Unit;
  lit: ReadonlySet<string>;
  changed: ReadonlySet<string>;
  /** Who moved the values last: the Chatbot's moves count the figures. */
  lastBy?: MovedBy | null;
};

/**
 * Every name and amount of a picture again, in words and figures. Each row
 * carries its amount's key, so pointing at it lights its block and control.
 */
export function Ledger({
  groups,
  unit,
  lit,
  changed,
  lastBy = null,
}: LedgerProps) {
  const write = (n: number) => formatIn(unit, n);
  return (
    <div className={styles.ledger} data-count={groups.length}>
      {groups.map((group) => (
        <div key={group.key} className={styles.group}>
          {group.name ? <p className={styles.name}>{group.name}</p> : null}
          <ul className={styles.rows}>
            {group.rows.map((row) => (
              <li
                key={row.key}
                className={styles.row}
                data-ledger-row={row.key}
                data-series={row.series}
                data-lit={lit.has(row.key) || undefined}
                data-changed={changed.has(row.key) || undefined}
                data-zero={row.value === 0 || undefined}
              >
                <span className={styles.swatch} aria-hidden="true" />
                <span className={styles.rowName}>
                  {row.name}
                  {row.note ? (
                    <span className={styles.note}> {row.note}</span>
                  ) : null}
                </span>
                <Count
                  className={styles.amount}
                  value={row.value}
                  by={lastBy}
                  format={write}
                />
              </li>
            ))}
          </ul>
          {group.total ? (
            <p className={styles.total}>
              <span>{group.total.name}</span>
              <Count
                className={styles.amount}
                value={group.total.value}
                by={lastBy}
                format={write}
              />
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
