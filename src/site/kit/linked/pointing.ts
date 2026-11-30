// What lights what (docs/design-spec.md §7.8): pointing at a block, a Ledger
// row or a control lights the other two, and a block lights any coloured
// word for it too. A pointer resting on it, keyboard focus on a control, and
// a block held or a control moving all point. It is worked out here once,
// for every kind.

import { amountsOf, conceptOf, linksOf } from "../sums/links";
import type { Values, WidgetDef } from "../types";

/** The part of a Widget being pointed at, by the key of what it shows. */
export type Pointed = {
  from: "block" | "row" | "control";
  /** An amount key for a block or a row; a control key for a control. */
  key: string;
};

/** What one pointed-at part lights. */
export type Echo = {
  /** Amount keys whose blocks light. A pointed block shows its own hover instead. */
  blocks: ReadonlySet<string>;
  /** Amount keys whose Ledger rows light. */
  rows: ReadonlySet<string>;
  /** Controls that light. A pointed control lights none, itself included. */
  controls: ReadonlySet<string>;
  /** Keys a coloured word can name for a pointed block: those words light. */
  words: ReadonlySet<string>;
};

const nothing: Echo = {
  blocks: new Set(),
  rows: new Set(),
  controls: new Set(),
  words: new Set(),
};

/**
 * What lights while a part of this Widget is pointed at. A block or a row
 * lights its amount's row and block and every control that moves it; a
 * control lights the blocks and rows of the amounts it moves. A block also
 * lights the words that name it: its amount's key or concept, or a control
 * that moves it.
 */
export function echoOf(
  def: WidgetDef,
  values: Values,
  pointed: Pointed | null,
): Echo {
  if (!pointed) return nothing;
  // The amounts the picture draws now: only those can light.
  const drawn = new Set(
    amountsOf(def.model(values)).map((amount) => amount.key),
  );
  const links = linksOf(def, values);
  if (pointed.from === "control") {
    const moves = links[pointed.key];
    if (!moves) return nothing;
    const lit = new Set(
      moves.map((link) => link.key).filter((key) => drawn.has(key)),
    );
    return { blocks: lit, rows: lit, controls: new Set(), words: new Set() };
  }
  if (!drawn.has(pointed.key)) return nothing;
  const movers = def.controls
    .filter((control) =>
      links[control.key]?.some((link) => link.key === pointed.key),
    )
    .map((control) => control.key);
  const lit = new Set([pointed.key]);
  const block = pointed.from === "block";
  return {
    blocks: block ? new Set() : lit,
    rows: lit,
    controls: new Set(movers),
    words: block
      ? new Set([pointed.key, conceptOf(pointed.key), ...movers])
      : new Set(),
  };
}
