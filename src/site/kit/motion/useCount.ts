import { useLayoutEffect, useRef } from "react";
import { advance, settled, springs } from "../sums/spring";
import type { MovedBy } from "../types";
import { reducedMotion } from "./reduced";

/**
 * A figure that counts. When the Chatbot moves a value, `draw` is called
 * every frame with the value in between, on the Chatbot's soft spring, from
 * where it was to where it is now, and last with the value itself
 * (`done`). Any other change, and any change with reduced motion, is drawn
 * at once. The figure is drawn before paint, so the new value never flashes
 * first.
 */
export function useCount(
  value: number,
  by: MovedBy | null,
  draw: (shown: number, done: boolean) => void,
): void {
  const drawRef = useRef(draw);
  const state = useRef({ x: value, v: 0, target: value, frame: 0 });

  useLayoutEffect(() => {
    drawRef.current = draw;
  });

  useLayoutEffect(() => {
    const count = state.current;
    if (count.target === value) return;
    count.target = value;
    cancelAnimationFrame(count.frame);
    if (by !== "chatbot" || reducedMotion()) {
      Object.assign(count, { x: value, v: 0, frame: 0 });
      drawRef.current(value, true);
      return;
    }
    const range = Math.max(1, Math.abs(value - count.x));
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      const next = advance(count, value, dt, springs.chatbot);
      if (settled(next, value, range)) {
        Object.assign(count, { x: value, v: 0, frame: 0 });
        drawRef.current(value, true);
        return;
      }
      Object.assign(count, next);
      drawRef.current(next.x, false);
      count.frame = requestAnimationFrame(tick);
    };
    drawRef.current(count.x, false);
    count.frame = requestAnimationFrame(tick);
  }, [value, by]);

  useLayoutEffect(() => {
    const count = state.current;
    return () => cancelAnimationFrame(count.frame);
  }, []);
}
