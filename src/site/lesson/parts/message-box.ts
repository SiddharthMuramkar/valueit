/** What the message box reads off a key press. */
export interface KeyPress {
  key: string;
  shiftKey: boolean;
  isComposing: boolean;
  keyCode: number;
}

/**
 * What a key press in the message box does:
 * - "type": anything but a plain Enter. The box takes it as typing, so Shift
 *   and Enter make a new line.
 * - "send": a plain Enter. It sends, and never makes a new line, even when
 *   there is nothing to send.
 * - "nothing": a plain Enter that confirms a word in an input method
 *   (Japanese, Chinese, Korean). It neither sends nor makes a new line.
 *   Browsers mark that Enter as composing; Safari, which reports it late,
 *   marks it with key code 229.
 */
export function keyEffect(press: KeyPress): "type" | "send" | "nothing" {
  if (press.key !== "Enter" || press.shiftKey) return "type";
  return press.isComposing || press.keyCode === 229 ? "nothing" : "send";
}
