import { formatIn } from "../sums/format";
import type { Series, Unit } from "../types";
import styles from "./Bars.module.css";
import { vars } from "./vars";

export type BarRow = {
  key: string;
  name: string;
  value: number;
  series: Series;
  /** Where the bar starts on the scale; 0 unless it is a step of a bridge. */
  from?: number;
  /** The figure as written, when not the plain amount ("−14,000", "+12,500"). */
  text?: string;
  /** Words after the figure, such as "below zero". */
  mark?: string;
  /** A line under the name. */
  note?: string;
  /** A total or a profit figure: set heavier. */
  strong?: boolean;
  /** Drawn as an outline: a loss, or an amount below zero. */
  hollow?: boolean;
  /** A figure written beside the others, not drawn to scale. */
  noBar?: boolean;
};

export type BarGroup = {
  key: string;
  name?: string;
  rows: readonly BarRow[];
  /** Across every column. */
  wide?: boolean;
};

export type BarsProps = {
  groups: readonly BarGroup[];
  scale: { max: number; min: number };
  unit: Unit;
  lit: ReadonlySet<string>;
  changed: ReadonlySet<string>;
  /** Two columns of groups when there is room. */
  columns?: 1 | 2;
};

/**
 * Plain bars on one scale, each with its name and figure: a ledger with a
 * bar in every row. The plain kinds draw with it until each has its own.
 */
export function Bars({
  groups,
  scale,
  unit,
  lit,
  changed,
  columns = 1,
}: BarsProps) {
  const span = scale.max - scale.min;
  return (
    <div
      className={styles.bars}
      data-columns={columns}
      style={vars({ "--floor": (0 - scale.min) / span })}
    >
      {groups.map((group) => (
        <div
          key={group.key}
          className={styles.group}
          data-wide={group.wide || undefined}
        >
          {group.name ? <p className={styles.groupName}>{group.name}</p> : null}
          <ul className={styles.rows}>
            {group.rows.map((row) => {
              const from = row.from ?? 0;
              const low = Math.min(from, from + row.value);
              return (
                <li
                  key={row.key}
                  className={styles.row}
                  data-series={row.series}
                  data-strong={row.strong || undefined}
                  data-hollow={row.hollow || undefined}
                  data-lit={lit.has(row.key) || undefined}
                  data-changed={changed.has(row.key) || undefined}
                >
                  <span className={styles.name}>
                    {row.name}
                    {row.note ? (
                      <span className={styles.note}>{row.note}</span>
                    ) : null}
                  </span>
                  <span
                    className={styles.track}
                    data-empty={row.noBar || undefined}
                    aria-hidden="true"
                  >
                    {row.noBar ? null : (
                      <span
                        className={styles.bar}
                        data-fall={row.value < 0 || undefined}
                        style={vars({
                          "--o": low / span,
                          "--v": Math.abs(row.value) / span,
                        })}
                      />
                    )}
                  </span>
                  <span className={styles.figure}>
                    {row.text ?? formatIn(unit, row.value)}
                    {row.mark ? (
                      <span className={styles.mark}> {row.mark}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
