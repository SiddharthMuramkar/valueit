"use client";

import { useEffect, useRef, useState } from "react";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { Widget } from "@/site/kit/Widget";
import { ThinkingMark } from "@/site/lesson/parts";
import { Stage } from "@/site/ui/Stage";
import { SampleLabel } from "./SampleLabel";
import { clock, clockName, waitAfter } from "./sentences";
import styles from "./Wait.module.css";

/** How long "Show the wait" runs before it stops by itself. */
const waitSeconds = 30;

/**
 * The stage of "Replies are slow": the balance sheet lying flat, Maya's own
 * money movable, and under it the thinking line. "Show the wait" runs the
 * mark and the clock to 0:30 and stops by itself, with "Stop" meanwhile;
 * the Widget can be moved all the while.
 */
export function WaitLive() {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState<number | null>(null);
  const started = useRef(0);

  useEffect(() => {
    if (!running) return;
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
  }, [running]);

  // The still mark builds once, the first time it is seen.
  const line = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = line.current;
    if (!element || seen) return;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setSeen(true);
        watch.disconnect();
      }
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, [seen]);

  function show() {
    started.current = performance.now();
    setSeconds(0);
    setEnded(null);
    setRunning(true);
  }

  function stop() {
    setRunning(false);
    setEnded(seconds);
  }

  return (
    <Stage
      slot={
        <span className={styles.labels}>
          <SampleLabel text={shared.recordingLabel} />
          <SampleLabel text={shared.sampleLabel} />
        </span>
      }
    >
      <div className={styles.play}>
        <Widget
          id="balance-sheet"
          controls={["own"]}
          start={{ own: 6_000, loan: 5_000 }}
          lay="flat"
          headingLevel={3}
          className={styles.widget}
        />
        <div
          ref={line}
          className={styles.thinking}
          data-running={running || undefined}
          data-seen={seen || undefined}
        >
          <span
            className={styles.clock}
            role="timer"
            aria-label={clockName(seconds)}
          >
            {clock(seconds)}
          </span>
          {running ? (
            <ThinkingMark words={home.wait.waitingLine} />
          ) : (
            <div className={styles.still}>
              <span
                className={styles.mark}
                role="img"
                aria-label={home.wait.markName}
              >
                <span />
                <span />
                <span />
              </span>
              <p className={styles.words}>{home.wait.waitingLine}</p>
            </div>
          )}
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.button}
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
