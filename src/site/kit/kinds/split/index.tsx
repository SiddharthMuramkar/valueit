import { Bars } from "../../parts/Bars";
import { amountRow } from "../../parts/rows";
import { formatAmount, formatSigned } from "../../sums/format";
import type { KindModule, KindProps } from "../../types";
import styles from "./Split.module.css";

/**
 * Plain for now: the amount being shared out, then each claimant in payment
 * order with what it put in, what it gets and the result beside it.
 */
export function SplitDrawing({
  picture,
  scale,
  unit,
  lit,
  changed,
}: KindProps<"split">) {
  return (
    <div className={styles.picture}>
      <Bars
        scale={scale}
        unit={unit}
        lit={lit}
        changed={changed}
        groups={[
          {
            key: "whole",
            rows: [{ ...amountRow(picture.whole), strong: true }],
          },
          ...picture.shares.map((share, index) => ({
            key: share.key,
            name: share.who,
            rows: [
              amountRow(share.putIn),
              { ...amountRow(share), strong: true },
              {
                key: share.beside.key,
                name: share.beside.name,
                value: share.beside.value,
                series: share.beside.series,
                noBar: true,
                // The first claimant's figure is a loss; the last one's can go either way.
                text:
                  index === picture.shares.length - 1
                    ? formatSigned(share.beside.value)
                    : formatAmount(share.beside.value),
              },
            ],
          })),
        ]}
      />
    </div>
  );
}

export const split: KindModule<"split"> = {
  Picture: SplitDrawing,
  headlines: (picture) =>
    picture.shares.flatMap((share) => [
      { name: share.name, value: share.value },
      { name: share.beside.name, value: share.beside.value },
    ]),
};
