import { Bars } from "../../parts/Bars";
import { amountRow, sheetGroups } from "../../parts/rows";
import type { KindModule, KindProps } from "../../types";
import styles from "./Switch.module.css";

/**
 * Plain for now: the balance sheet the switch gives, and the amounts beside
 * it. The switch itself, and which way it is set, is the Widget's control.
 */
export function SwitchDrawing({
  picture,
  scale,
  unit,
  lit,
  changed,
}: KindProps<"switch">) {
  return (
    <div className={styles.picture}>
      <Bars
        scale={scale}
        unit={unit}
        lit={lit}
        changed={changed}
        columns={2}
        groups={[
          ...sheetGroups(picture.sheet),
          ...(picture.aside?.length
            ? [
                {
                  key: "aside",
                  wide: true,
                  rows: picture.aside.map(amountRow),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

export const switchKind: KindModule<"switch"> = {
  Picture: SwitchDrawing,
  headlines: (picture) =>
    picture.sheet.stacks.map((stack) => ({
      name: stack.name,
      value: stack.total,
    })),
};
