import { type BarRow, Bars } from "../../parts/Bars";
import { amountRow, sheetGroups } from "../../parts/rows";
import { formatIn, formatSigned } from "../../sums/format";
import type { KindModule, KindProps } from "../../types";
import { words } from "../../words";
import styles from "./Bridge.module.css";

/**
 * Plain for now: the year's profit; cash at the start, each step of the year
 * signed, money in as a plus and money out as a minus, to cash at the end;
 * then the balance sheet on the first day and on the last.
 */
export function BridgeDrawing({
  picture,
  scale,
  unit,
  lit,
  changed,
}: KindProps<"bridge">) {
  let at = picture.start.value;
  const steps = picture.steps.map((step): BarRow => {
    const row: BarRow = {
      key: step.key,
      name: step.name,
      value: step.value,
      series: step.series,
      from: at,
      text: formatSigned(step.value),
      ...(step.parts?.length
        ? {
            note: step.parts
              .map((part) =>
                words.figure(part.name, formatIn(unit, part.value)),
              )
              .join(" · "),
          }
        : {}),
    };
    at += step.value;
    return row;
  });
  return (
    <div className={styles.picture}>
      <Bars
        scale={scale}
        unit={unit}
        lit={lit}
        changed={changed}
        columns={2}
        groups={[
          {
            key: "year",
            wide: true,
            rows: [
              { ...amountRow(picture.profit), strong: true },
              { ...amountRow(picture.start), strong: true },
              ...steps,
              { ...amountRow(picture.end), strong: true },
            ],
          },
          ...sheetGroups(picture.sheets.before),
          ...sheetGroups(picture.sheets.after),
        ]}
      />
    </div>
  );
}

export const bridge: KindModule<"bridge"> = {
  Picture: BridgeDrawing,
  headlines: (picture) => [
    { name: picture.profit.name, value: picture.profit.value },
    { name: picture.end.name, value: picture.end.value },
    ...picture.sheets.after.stacks.map((stack) => ({
      name: stack.name,
      value: stack.total,
    })),
  ],
};
