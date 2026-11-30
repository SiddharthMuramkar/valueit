"use client";

import { useEffect, useRef, useState } from "react";
import { clockOf } from "./clock";
import { LessonButton } from "./LessonButton";
import { ThinkingBars } from "./ThinkingBars";
import styles from "./ThinkingMark.module.css";

/**
 * The thinking row, shown while the Chatbot writes a reply, which can take
 * half a minute: the time since it began, the mark, honest words, and Pause.
 * The time counts even with reduced motion, when the mark stands still.
 * Pause holds both the mark and the time on screen; Play shows the time as it
 * really is. The words sit in a polite status that never changes, so a screen
 * reader hears them once at most; the time is a timer it can read and is
 * never announced.
 */
export function ThinkingMark({
  words,
  clock = true,
}: {
  words: string;
  /** False where the caller shows its own clock beside the mark. */
  clock?: boolean;
}) {
  const [paused, setPaused] = useState(false);
  const seconds = useSecondsShown(paused || !clock);
  return (
    <div className={styles.thinking}>
      {clock ? (
        <span className={styles.time} role="timer">
          {clockOf(seconds)}
        </span>
      ) : null}
      <ThinkingBars moving={!paused} />
      <output className={styles.words}>{words}</output>
      <LessonButton
        kind={paused ? "play" : "pause"}
        onClick={() => setPaused((was) => !was)}
      />
    </div>
  );
}

/** Whole seconds since the row first showed, held still while `held`. */
function useSecondsShown(held: boolean): number {
  const shown = useRef<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    shown.current ??= performance.now();
    if (held) return;
    const since = shown.current;
    const tick = () =>
      setSeconds(Math.floor((performance.now() - since) / 1000));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [held]);
  return seconds;
}
