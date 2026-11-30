/** What the message box reads off a key press. */
export interface KeyPress {
  key: string;
  shiftKey: boolean;
  isComposing: boolean;
  keyCode: number;
}

/**
 * Enter sends; Shift and Enter make a new line. An Enter that confirms a word
 * in an input method (Japanese, Chinese, Korean) never sends: browsers mark it
 * as composing, and Safari, which delivers it late, as key code 229.
 */
export function enterSends(press: KeyPress): boolean {
  if (press.key !== "Enter" || press.shiftKey) return false;
  return !press.isComposing && press.keyCode !== 229;
}
