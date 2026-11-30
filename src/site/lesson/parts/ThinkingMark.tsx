"use client";

import { useState } from "react";
import { Icon } from "./icons";
import styles from "./ThinkingMark.module.css";
import { lessonWords } from "./words";

/**
 * The calm mark shown while the Chatbot thinks, the one thing allowed to
 * loop, with honest words beside it. It can be paused, and it stands still by
 * itself when the reader asks for reduced motion. The words sit in a polite
 * status that never changes, so a screen reader hears them once at most.
 */
export function ThinkingMark({ words }: { words: string }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className={styles.thinking} data-paused={paused || undefined}>
      <span className={styles.mark} aria-hidden="true">
        <span className={styles.block} />
        <span className={styles.block} />
        <span className={styles.block} />
      </span>
      <output className={styles.words}>{words}</output>
      <button
        type="button"
        className={styles.toggle}
        onClick={() => setPaused((was) => !was)}
      >
        <Icon name={paused ? "play" : "pause"} className={styles.icon} />
        <span>{paused ? lessonWords.play : lessonWords.pause}</span>
      </button>
    </div>
  );
}
