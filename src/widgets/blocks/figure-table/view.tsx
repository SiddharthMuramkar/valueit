"use client";

// FigureTable as the Student sees it: a table of figures, read by its title.
// Words about a row light the row, and words about one figure light that
// figure; when an amount moves, the figures that changed are marked.

import { createComponentImplementation } from "@a2ui/react";
import { useLinkedAmount } from "../../linked-highlighting";
import type { ShownAs, Tone } from "../shared-schema";
import { asFigure, useWhatChanged, WrittenFigure } from "../shared-view";
import { FigureTableApi } from "./api";

type Linked = ReturnType<typeof useLinkedAmount>;

/** One figure: lit when words point at it, or at its row. */
function FigureCell({
  row,
  heading,
  amount,
  shownAs,
  tone,
  rowLinked,
  changed,
}: {
  row: string;
  heading: string;
  amount: unknown;
  shownAs: ShownAs;
  tone?: Tone;
  rowLinked: Linked;
  changed?: boolean;
}) {
  const own = useLinkedAmount(`${row}, ${heading}`, tone);
  return (
    <td
      data-amount=""
      data-lit={own["data-lit"] || rowLinked["data-lit"]}
      data-link-lit={own["data-link-lit"] || rowLinked["data-link-lit"]}
      data-changed={changed || undefined}
      className="px-1.5 py-1 text-right whitespace-nowrap tabular-nums data-changed:bg-foreground/15"
    >
      <WrittenFigure value={amount} shownAs={shownAs} />
    </td>
  );
}

function FigureRow({
  label,
  amounts,
  tone,
  columns,
  changed,
}: {
  label: string;
  amounts: unknown[];
  tone?: Tone;
  columns: { heading: string; shownAs: ShownAs }[];
  changed?: boolean[];
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <tr className="border-t border-border">
      <th
        scope="row"
        {...linked}
        // A long name wraps, anywhere if it must, so the figures keep their room.
        className="py-1 pr-2 text-left font-medium wrap-anywhere"
      >
        {tone && (
          <span
            aria-hidden="true"
            className="mr-1.5 inline-block size-2.5 rounded-xs align-baseline"
            style={{ backgroundColor: `var(--tone-${tone})` }}
          />
        )}
        {label}
      </th>
      {columns.map((column, at) => (
        <FigureCell
          key={column.heading}
          row={label}
          heading={column.heading}
          amount={amounts[at]}
          shownAs={column.shownAs}
          tone={tone}
          rowLinked={linked}
          changed={changed?.[at]}
        />
      ))}
    </tr>
  );
}

export const FigureTableView = createComponentImplementation(
  FigureTableApi,
  ({ props }) => {
    const { title, columns, rows } = props;
    const changed = useWhatChanged(
      rows.flatMap((row) =>
        columns.map((_, at) => asFigure((row.amounts as unknown[])[at])),
      ),
    );
    return (
      // In a narrow pane the figures step down a size, so three columns fit.
      <div className="@container min-w-0">
        <table className="w-full border-collapse text-sm leading-tight @max-[22rem]:text-xs">
          <caption className="pb-1 text-left text-sm text-muted-foreground">
            {title}
          </caption>
          <thead>
            <tr>
              <td />
              {columns.map((column) => (
                <th
                  key={column.heading}
                  scope="col"
                  className="px-1.5 pb-1 text-right align-bottom font-medium text-muted-foreground wrap-break-word"
                >
                  {column.heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, place) => (
              <FigureRow
                key={row.label}
                label={row.label}
                amounts={row.amounts as unknown[]}
                tone={row.tone}
                columns={columns}
                changed={changed?.slice(
                  place * columns.length,
                  (place + 1) * columns.length,
                )}
              />
            ))}
          </tbody>
        </table>
      </div>
    );
  },
);
