import { cn } from "@/lib/utils";
import {
  type PrivacyColumn,
  type PrivacyRow,
  privacy,
} from "@/site/content/privacy";
import { Table } from "@/site/ui/Table";
import { Tag } from "@/site/ui/Tag";
import styles from "./PrivacyLedger.module.css";

const columns: readonly PrivacyColumn[] = ["what", "who", "where", "long"];

/** A sentence that says something is not decided or not checked. */
export function isUndecided(sentence: string): boolean {
  return /\bnot (decided|checked)\b/i.test(sentence);
}

/** A tag is a label: the undecided cell's words without their full stop. */
const notDecidedTag = privacy.notDecided.replace(/\.$/, "");

/**
 * A cell. One that says only that it is not decided yet is a dashed tag, as
 * everything not real yet is. In a longer cell, a sentence that says what is
 * not decided is set apart by weight, so it reads as the open question it
 * is, apart from what is settled.
 */
function Cell({ text }: { text: string }) {
  if (text === privacy.notDecided) return <Tag dashed>{notDecidedTag}</Tag>;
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
 * The site's table where the page is wide enough, its header row in view
 * from a 64rem page; on a phone each row is a small ruled block with the
 * column names as labels.
 */
export function PrivacyLedger({ rows }: { rows: readonly PrivacyRow[] }) {
  return (
    <div>
      <Table stickyHead className={styles.table}>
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
              <th scope="row">{row.what}</th>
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
      </Table>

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
