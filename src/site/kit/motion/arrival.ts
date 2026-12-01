// The "being built" arrival as data: when each part arrives. Blocks land
// floor first, one stagger apart (55 ms, --stagger in royal.css), each
// falling 8px into place as it fades in, in --t-base on --ease-out; once the
// last has landed, the totals, the "=", the Ledger and the controls follow in
// one fade. Nothing overshoots. The CSS in Widget.module.css and
// Ledger.module.css draws it from the same figures, carried on --build-n.

/** A block's landing: --t-base. */
const landMs = 220;
/** Between one block's landing and the next: --stagger. */
const staggerMs = 55;
/** The one fade that follows the blocks: --t-base. */
const fadeMs = 220;
/** How long the dashed plan shows before the first block lands. */
export const planMs = 220;

export type Landing = {
  /** When each block starts to land, floor first. */
  blocks: readonly number[];
  /** When the totals, the "=", the Ledger and the controls start to fade in. */
  fade: number;
  /** When the last part is still. */
  done: number;
};

/**
 * When each part arrives, in milliseconds from the start of "landing", for a
 * picture whose tallest stack has `blocks` blocks.
 */
export function landing(blocks: number): Landing {
  const n = Math.max(1, blocks);
  const starts = Array.from({ length: n }, (_, i) => i * staggerMs);
  const fade = (n - 1) * staggerMs + landMs;
  return { blocks: starts, fade, done: fade + fadeMs };
}
