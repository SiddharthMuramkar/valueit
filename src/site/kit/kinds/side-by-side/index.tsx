import { type BarGroup, Bars } from "../../parts/Bars";
import { amountRow, cascadeRows, sheetGroups } from "../../parts/rows";
import type { Case, KindModule, KindProps } from "../../types";
import styles from "./SideBySide.module.css";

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

/** Plain for now: two cases on one scale, one beside the other. */
export function SideBySideDrawing({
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

export const sideBySide: KindModule<"side-by-side"> = {
  Picture: SideBySideDrawing,
  headlines: (picture) =>
    picture.cases.flatMap((each) =>
      each.picture.kind === "stacks"
        ? each.picture.stacks.map((stack) => ({
            name: `${each.name}, ${stack.name}`,
            value: stack.total,
          }))
        : each.picture.lines
            .filter((line) => line.role === "result")
            .slice(-1)
            .map((line) => ({
              name: `${each.name}, ${line.name}`,
              value: line.value,
            })),
    ),
};
