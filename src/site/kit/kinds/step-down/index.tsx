import { Bars } from "../../parts/Bars";
import { cascadeRows } from "../../parts/rows";
import type { KindModule, KindProps } from "../../types";
import styles from "./StepDown.module.css";

/**
 * Plain for now: sales at the top, each cost a step down, each profit figure
 * a bar with one line on what it measures.
 */
export function StepDownDrawing({
  picture,
  scale,
  unit,
  lit,
  changed,
}: KindProps<"step-down">) {
  return (
    <div className={styles.picture}>
      <Bars
        scale={scale}
        unit={unit}
        lit={lit}
        changed={changed}
        groups={[
          {
            key: "lines",
            ...(picture.date ? { name: picture.date } : {}),
            rows: cascadeRows(picture, changed),
          },
        ]}
      />
    </div>
  );
}

export const stepDown: KindModule<"step-down"> = {
  Picture: StepDownDrawing,
  headlines: (picture) =>
    picture.lines
      .filter((line) => line.role === "result")
      .map((line) => ({ name: line.name, value: line.value })),
};
