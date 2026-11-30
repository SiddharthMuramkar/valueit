"use client";

// The view helpers every Building block shares: writing a figure, a solid
// block's lit top edge, and which figures changed when the amounts last moved.

import { useState } from "react";
import { writeFigure } from "@/lesson-plans/figures";
import type { ShownAs } from "./shared-schema";

/** A figure a block can draw: a finite number, or nothing. */
export const asFigure = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** A solid block's lit top edge, in the Royal blocks look. */
export const litTop = "shadow-[inset_0_2px_0_rgb(255_255_255/0.25)]";

/**
 * A figure as the Student reads it: as the Lesson Plan writes it where the
 * block says how, and a dash where there is no figure.
 */
export const written = (value: unknown, shownAs?: ShownAs) => {
  const figure = asFigure(value);
  return figure === undefined ? "—" : writeFigure(figure, shownAs);
};

/**
 * A figure as the Student reads it, for a block in its own folder. Where its
 * finance rule refused the amounts it was given there is no figure: it shows a
 * dash, and says so to a screen reader.
 */
export function WrittenFigure({
  value,
  shownAs,
}: {
  value: unknown;
  shownAs?: ShownAs;
}) {
  if (asFigure(value) !== undefined) return written(value, shownAs);
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="sr-only">
        no figure: its finance rule refused these amounts
      </span>
    </>
  );
}

/**
 * Which figures changed when the amounts last moved: undefined until they
 * first move, then whether each figure differs from what it was just before.
 */
export function useWhatChanged(amounts: (number | undefined)[]) {
  const [before, setBefore] = useState(amounts);
  const [changed, setChanged] = useState<boolean[]>();
  const moved =
    amounts.length !== before.length ||
    amounts.some((amount, place) => amount !== before[place]);
  if (moved) {
    setBefore(amounts);
    setChanged(amounts.map((amount, place) => amount !== before[place]));
  }
  return changed;
}
