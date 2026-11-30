import { formatIn } from "../sums/format";
import type { LedgerGroup, Unit } from "../types";
import styles from "./Ledger.module.css";

export type LedgerProps = {
  groups: readonly LedgerGroup[];
  unit: Unit;
  lit: ReadonlySet<string>;
  changed: ReadonlySet<string>;
};

/** Every name and amount of a picture again, in words and figures. */
export function Ledger({ groups, unit, lit, changed }: LedgerProps) {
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
                <span className={styles.amount}>
                  {formatIn(unit, row.value)}
                </span>
              </li>
            ))}
          </ul>
          {group.total ? (
            <p className={styles.total}>
              <span>{group.total.name}</span>
              <span className={styles.amount}>
                {formatIn(unit, group.total.value)}
              </span>
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
