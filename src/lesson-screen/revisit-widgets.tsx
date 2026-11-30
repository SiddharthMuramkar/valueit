"use client";

import { type ReactNode, useState } from "react";
import type { SavedWidget } from "@/widgets/amounts";
import { WidgetStage } from "./widget-pane";

/** An earlier Widget gets the same space as the current Widget on a finished Lesson. */
export function RevisitWidgets({
  earlier,
  amountsAddress,
  attemptNumber,
  children,
}: {
  earlier: SavedWidget[];
  amountsAddress: string;
  attemptNumber: number;
  children: ReactNode;
}) {
  const [selection, setSelection] = useState("");
  const widget = earlier.find((w) => w.surfaceId === selection);
  return (
    <>
      {earlier.length > 0 && (
        <label className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-1 text-sm">
          Widget to revisit
          <select
            value={widget?.surfaceId ?? ""}
            onChange={(event) => setSelection(event.target.value)}
            className="rounded border border-border bg-card px-2 py-1"
          >
            <option value="">Current Widget</option>
            {earlier.map((w, i) => (
              <option key={w.surfaceId} value={w.surfaceId}>
                Earlier Widget {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {widget ? (
        <WidgetStage
          key={widget.surfaceId}
          saved={[widget]}
          replayOnly
          amountsAddress={amountsAddress}
          attemptNumber={attemptNumber}
        >
          {children}
        </WidgetStage>
      ) : (
        children
      )}
    </>
  );
}
