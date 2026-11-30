import { type Move, type PartNumber, partCount } from "./player";

/**
 * Where a key is left to the thing that has focus: a field takes what is
 * typed, the Widget tabs and the coloured words move along themselves with
 * the arrow keys, and a Widget's controls take arrows and digits.
 */
const leftAlone = [
  "input",
  "textarea",
  "select",
  '[contenteditable]:not([contenteditable="false"])',
  '[role="tablist"]',
  "[data-term]",
  "[data-widget]",
].join(", ");

/** The parts of a key press that decide whether the player answers it. */
export type KeyPress = {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  defaultPrevented: boolean;
  isComposing: boolean;
  target: EventTarget | null;
};

/**
 * What a key pressed inside the sample player does: Left and Right step to
 * the previous and next part, 1 to 8 jump to a part. Anything else, a key
 * already used by the thing with focus, a key held with Ctrl, Alt or Meta
 * (Shift is fine: some keyboards need it for digits), a key that picks a word
 * in an input method, and any key inside a field, a coloured word or a Widget
 * is left alone.
 */
export function partKeyMove(press: KeyPress): Move | null {
  if (press.defaultPrevented || press.isComposing) return null;
  if (press.ctrlKey || press.altKey || press.metaKey) return null;
  const move = moveFor(press.key);
  if (!move) return null;
  const target = press.target;
  if (target instanceof Element && target.closest(leftAlone)) return null;
  return move;
}

function moveFor(key: string): Move | null {
  if (key === "ArrowLeft") return { type: "previous" };
  if (key === "ArrowRight") return { type: "next" };
  const n = Number(key);
  if (key.length === 1 && Number.isInteger(n) && n >= 1 && n <= partCount) {
    return { type: "go", part: n as PartNumber };
  }
  return null;
}
