import { useCallback, useEffect, useRef, useState } from "react";
import { settleTime, springs } from "../sums/spring";
import type { MovedBy } from "../types";
import { reducedMotion } from "./reduced";

export type ChatbotHand = {
  /** Move a control to `value` on the Chatbot's behalf. */
  move: (key: string, value: number) => void;
  /** The control the Chatbot's hand is on right now, or null. */
  holding: string | null;
  /** The Student touched the Widget: the hand lets go at once. */
  release: () => void;
};

/** How long the hand stays on a control: until the soft spring is still. */
export const handHoldMs = Math.round(settleTime(springs.chatbot) * 1000);

/**
 * The Chatbot's hand on a Widget.
 *
 * `commit` is the Widget's own: it snaps the value, stores it, and marks the
 * change as the Chatbot's, which picks the softer spring (250 / 24), counts
 * the figures from the old value to the new and puts the line "The Chatbot
 * set … to …" over the controls. The final value is committed once; the
 * picture, the control and the figures travel there on the spring.
 *
 * `holding` names the control from the move until the spring is still
 * (`handHoldMs`), so the control shows whose hand is on it; a second move
 * replaces the first, and `release` (the Student touching the Widget) ends it
 * at once. With `prefers-reduced-motion: reduce` the value is committed at
 * once and nothing is held.
 */
export function useChatbotHand(
  commit: (key: string, value: number, by: MovedBy) => void,
): ChatbotHand {
  const [holding, setHolding] = useState<string | null>(null);
  const timer = useRef(0);

  const release = useCallback(() => {
    window.clearTimeout(timer.current);
    setHolding(null);
  }, []);

  const move = useCallback(
    (key: string, value: number) => {
      window.clearTimeout(timer.current);
      commit(key, value, "chatbot");
      if (reducedMotion()) {
        setHolding(null);
        return;
      }
      setHolding(key);
      timer.current = window.setTimeout(() => setHolding(null), handHoldMs);
    },
    [commit],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { move, holding, release };
}
