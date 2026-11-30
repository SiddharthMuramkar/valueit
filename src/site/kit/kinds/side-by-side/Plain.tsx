import { type BarGroup, Bars } from "../../parts/Bars";
import { amountRow, cascadeRows, sheetGroups } from "../../parts/rows";
import type { Case, KindProps } from "../../types";
import styles from "./Plain.module.css";

function caseGroups(each: Case, changed: ReadonlySet<string>): BarGroup[] {
  const picture =
    each.picture.kind === "stacks"
      ? sheetGroups(each.picture)
      : [
          {
            key: `${each.key}.lines`,
            rows: cascadeRows(each.picture, changed),
          },
        ];
  return [
    ...picture,
    ...(each.aside?.length
      ? [{ key: `${each.key}.aside`, rows: each.aside.map(amountRow) }]
      : []),
  ];
}

/** Two cases of lines on one scale, one beside the other, drawn plainly. */
export function PlainSideBySide({
  picture,
  scale,
  unit,
  lit,
  changed,
}: KindProps<"side-by-side">) {
  return (
    <div className={styles.picture}>
      <div className={styles.cases}>
        {picture.cases.map((each) => (
          <div key={each.key} className={styles.case}>
            <p className={styles.name}>{each.name}</p>
            <Bars
              scale={scale}
              unit={unit}
              lit={lit}
              changed={changed}
              groups={caseGroups(each, changed)}
            />
          </div>
        ))}
      </div>
      {picture.note ? <p className={styles.note}>{picture.note}</p> : null}
    </div>
  );
}
