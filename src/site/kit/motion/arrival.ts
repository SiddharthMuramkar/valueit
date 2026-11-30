// The "being built" arrival as data: when each part lands. Blocks land floor
// first, one stagger apart (55 ms, --stagger in royal.css); the totals and the
// equals mark follow; the ledger fills a row at a time; the controls rise last.
// The CSS in Widget.module.css and Ledger.module.css draws it from the same
// figures, carried on --build-n.

/** A block's fall onto the floor. */
export const landMs = 360;
export const staggerMs = 55;
/** How long the dashed plan shows before the first block lands. */
export const planMs = 220;
/** After the blocks: the totals, the equals mark, the ledger rows, the controls. */
export const headsAfterMs = 90;
export const headsMs = 220;
export const equalsAfterMs = 190;
export const equalsMs = 300;
export const rowStaggerMs = 35;
export const rowMs = 220;
export const controlsAfterMs = 90;
export const controlsMs = 340;

export type Landing = {
  /** When each block starts to land, floor first. */
  blocks: readonly number[];
  heads: number;
  equals: number;
  /** When each ledger row starts to fill, top first. */
  rows: readonly number[];
  controls: number;
  /** When the last part is still. */
  done: number;
};

/**
 * When each part lands, in milliseconds from the start of "landing", for a
 * picture whose tallest stack has `blocks` blocks and a ledger of `rows`.
 */
export function landing(blocks: number, rows = 0): Landing {
  const n = Math.max(1, blocks);
  const after = n * staggerMs;
  const starts = Array.from({ length: n }, (_, i) => i * staggerMs);
  const rowStarts = Array.from(
    { length: rows },
    (_, i) => after + (i + 1) * rowStaggerMs,
  );
  const heads = after + headsAfterMs;
  const equals = after + equalsAfterMs;
  const controls = after + controlsAfterMs;
  const done = Math.max(
    (starts.at(-1) ?? 0) + landMs,
    heads + headsMs,
    equals + equalsMs,
    (rowStarts.at(-1) ?? 0) + rowMs,
    controls + controlsMs,
  );
  return { blocks: starts, heads, equals, rows: rowStarts, controls, done };
}
