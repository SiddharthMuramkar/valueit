import { useCallback } from "react";
import type { MovedBy } from "../types";

export type ChatbotHand = {
  /** Move a control to `value` on the Chatbot's behalf. */
  move: (key: string, value: number) => void;
  /** The control the Chatbot's hand is on right now, or null. */
  holding: string | null;
};

/**
 * The Chatbot's hand on a Widget.
 *
 * `commit` is the Widget's own: it snaps the value, stores it, and marks the
 * change as the Chatbot's, which picks the softer spring and puts the line
 * "The Chatbot set … to …" under the picture.
 *
 * What the real version must do:
 * - Commit the final value once, by "chatbot", so the picture springs there
 *   at 250 / 24 and the figures count from the old value to the new.
 * - Report `holding` as that control's key from the move until the picture
 *   settles (about half a second), so the control can show whose hand is on
 *   it; then null. A second move replaces the first.
 * - With `prefers-reduced-motion: reduce`, commit at once and hold nothing.
 *
 * This version is instant: it commits at once and holds nothing.
 */
export function useChatbotHand(
  commit: (key: string, value: number, by: MovedBy) => void,
): ChatbotHand {
  const move = useCallback(
    (key: string, value: number) => commit(key, value, "chatbot"),
    [commit],
  );
  return { move, holding: null };
}
