/** What an observer last saw of one sample's row. */
export type RowSeen = {
  /** Whether the row crosses the line under the index bar. */
  crossing: boolean;
  /** The row's top, from the top of the window, when last seen. */
  top: number;
};

/**
 * The sample in view, from what the observers last saw of the rows, in page
 * order: the one whose row crosses the line under the index bar. Above the
 * first row, none; past the last, or with the last row in view whole (a page
 * that cannot scroll it up to the line), the last.
 */
export function sampleInView(
  seen: ReadonlyMap<string, RowSeen>,
  order: readonly string[],
  line: number,
  lastRowWhole: boolean,
): string | null {
  const last = order.at(-1) ?? null;
  if (lastRowWhole) return last;
  const crossing = order.filter((anchor) => seen.get(anchor)?.crossing);
  if (crossing.length > 0) return crossing.at(-1) ?? null;
  const first = seen.get(order[0]);
  if (first === undefined || first.top > line) return null;
  return last;
}
