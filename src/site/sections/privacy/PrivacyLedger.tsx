import { cn } from "@/lib/utils";
import {
  type PrivacyColumn,
  type PrivacyRow,
  privacy,
} from "@/site/content/privacy";
import styles from "./PrivacyLedger.module.css";

const columns: readonly PrivacyColumn[] = ["what", "who", "where", "long"];

/** A sentence that says something is not decided or not checked. */
export function isUndecided(sentence: string): boolean {
  return /\bnot (decided|checked)\b/i.test(sentence);
}

/**
 * A cell, sentence by sentence: what is not decided is set in ink, so it
 * reads as the open question it is, apart from what is settled.
 */
function Cell({ text }: { text: string }) {
  const sentences = text.split(/(?<=\.)\s+/);
  return sentences.map((sentence, index) => (
    <span
      key={sentence}
      className={cn(isUndecided(sentence) && styles.undecided)}
    >
      {index > 0 ? " " : null}
      {sentence}
    </span>
  ));
}

/**
 * The privacy ledger: what is kept, who sees it, where it goes, how long.
 * A table where the page is wide enough; on a phone each row is a small
 * list of its four answers.
 */
export function PrivacyLedger({ rows }: { rows: readonly PrivacyRow[] }) {
  return (
    <div className={styles.ledger}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className={styles[column]}>
                {privacy.columns[column]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className={styles.what}>
                {row.what}
              </th>
              <td>
                <Cell text={row.who} />
              </td>
              <td>
                <Cell text={row.where} />
              </td>
              <td>
                <Cell text={row.long} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className={styles.cards}>
        {rows.map((row) => (
          <li key={row.key}>
            <dl className={styles.card}>
              {columns.map((column) => (
                <div
                  key={column}
                  className={column === "what" ? styles.cardWhat : styles.pair}
                >
                  <dt className={column === "what" ? "sr-only" : undefined}>
                    {privacy.columns[column]}
                  </dt>
                  <dd>
                    <Cell text={row[column]} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
