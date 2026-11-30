"use client";

import { useEffect, useRef, useState } from "react";
import { home } from "@/site/content/home";
import { registry } from "@/site/kit/registry";
import { Widget } from "@/site/kit/Widget";
import { LessonButton } from "@/site/lesson/parts";
import { ThinkingBars } from "@/site/lesson/parts/ThinkingBars";
import { buttonClasses } from "@/site/ui/ButtonLink";
import { Stage } from "@/site/ui/Stage";
import { LaterTags } from "./LaterTags";
import { clock, clockName, waitAfter } from "./sentences";
import styles from "./Wait.module.css";

/** How long "Show the wait" runs before it stops by itself. */
const waitSeconds = 30;

/**
 * The stage of "Replies are slow": its title and tags in its head, the
 * balance sheet lying flat with Maya's own money movable, and under it the
 * thinking row of the Lesson screen: the time, the mark, the words, and
 * Pause while it runs. "Show the wait" runs the mark and the time to 0:30
 * and stops by itself, with "Stop" meanwhile; Pause holds both. The Widget
 * can be moved all the while.
 */
export function WaitLive() {
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState<number | null>(null);
  /** When the time shown would have been 0:00, had nothing paused it. */
  const started = useRef(0);

  useEffect(() => {
    if (!running || paused) return;
    const tick = () => {
      const now = Math.min(
        waitSeconds,
        Math.floor((performance.now() - started.current) / 1000),
      );
      setSeconds(now);
      if (now >= waitSeconds) {
        setRunning(false);
        setEnded(waitSeconds);
      }
    };
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [running, paused]);

  function show() {
    started.current = performance.now();
    setSeconds(0);
    setEnded(null);
    setPaused(false);
    setRunning(true);
  }

  function stop() {
    setRunning(false);
    setPaused(false);
    setEnded(seconds);
  }

  function pauseOrPlay() {
    // Playing on counts from the time held on screen.
    if (paused) started.current = performance.now() - seconds * 1000;
    setPaused(!paused);
  }

  return (
    <Stage title={registry["balance-sheet"].title} tag={<LaterTags />}>
      <div className={styles.play}>
        <Widget
          id="balance-sheet"
          controls={["own"]}
          start={{ own: 6_000, loan: 5_000 }}
          lay="flat"
          headingLevel={3}
          showTitle={false}
        />
        <div className={styles.thinking}>
          <span
            className={styles.clock}
            role="timer"
            aria-label={clockName(seconds)}
          >
            {clock(seconds)}
          </span>
          <span
            className={styles.mark}
            role="img"
            aria-label={home.wait.markName}
          >
            <ThinkingBars moving={running && !paused} />
          </span>
          <p className={styles.words}>{home.wait.waitingLine}</p>
          {/* Its room is kept while nothing runs, so nothing moves when it comes. */}
          <span className={styles.pause} data-shown={running || undefined}>
            <LessonButton
              kind={paused ? "play" : "pause"}
              onClick={pauseOrPlay}
            />
          </span>
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            className={buttonClasses("secondary")}
            onClick={running ? stop : show}
          >
            {running ? home.wait.stop : home.wait.show}
          </button>
          <p className={styles.after} role="status">
            {ended === null ? "" : waitAfter(ended)}
          </p>
        </div>
      </div>
    </Stage>
  );
}
