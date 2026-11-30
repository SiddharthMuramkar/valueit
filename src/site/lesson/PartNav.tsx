"use client";

import { type KeyboardEvent, useRef } from "react";
import { sampleLesson as t } from "@/site/content/sample-lesson";
import { ArrowRightIcon } from "@/site/ui/icons";
import styles from "./PartNav.module.css";
import { type PartNumber, partCount } from "./player";

const numbers = Array.from(
  { length: partCount },
  (_, at) => (at + 1) as PartNumber,
);

const keyMoves: Record<string, (part: number) => number> = {
  ArrowRight: (part) => (part % partCount) + 1,
  ArrowLeft: (part) => ((part + partCount - 2) % partCount) + 1,
  Home: () => 1,
  End: () => partCount,
};

/**
 * Under the screen: the eight parts as tabs, Previous and Next, the current
 * caption (said politely when it changes), then all eight as plain text.
 * Focus stays on whatever the visitor used; arrow keys move along the tabs.
 */
export function PartNav({
  part,
  panelId,
  onGo,
  onPrevious,
  onNext,
}: {
  part: PartNumber;
  /** The Lesson screen, the panel these tabs show. */
  panelId: string;
  onGo: (part: PartNumber) => void;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const tabs = useRef(new Map<number, HTMLButtonElement>());
  const current = t.parts[part - 1];

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const moveTo = keyMoves[event.key];
    if (!moveTo) return;
    event.preventDefault();
    const next = moveTo(part) as PartNumber;
    tabs.current.get(next)?.focus();
    onGo(next);
  }

  return (
    <div className={styles.nav}>
      <div className={styles.tabs} role="tablist" aria-label={t.controls.name}>
        {numbers.map((n) => {
          const on = n === part;
          return (
            <button
              key={n}
              ref={(node) => {
                if (node) tabs.current.set(n, node);
                else tabs.current.delete(n);
              }}
              type="button"
              role="tab"
              id={`${panelId}-part-${n}`}
              className={styles.tab}
              aria-selected={on}
              aria-controls={panelId}
              tabIndex={on ? 0 : -1}
              onClick={() => onGo(n)}
              onKeyDown={onKeyDown}
            >
              <span className={styles.bar} data-on={on || undefined} />
              <span className={styles.number}>{n}</span>
              <span className={styles.name}>{t.parts[n - 1].name}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.below}>
        <div className={styles.now}>
          <div aria-live="polite" aria-atomic="true">
            <p className={styles.nowName}>{current.name}</p>
            <p className={styles.caption}>{current.caption}</p>
          </div>
          <div className={styles.steps}>
            <button
              type="button"
              className={styles.step}
              aria-disabled={part === 1 || undefined}
              onClick={part === 1 ? undefined : onPrevious}
            >
              {t.controls.previous}
            </button>
            <button
              type="button"
              className={styles.step}
              aria-disabled={part === partCount || undefined}
              onClick={part === partCount ? undefined : onNext}
            >
              <span>{t.controls.next}</span>
              <ArrowRightIcon />
            </button>
          </div>
        </div>

        <ol className={styles.list}>
          {numbers.map((n) => (
            <li
              key={n}
              className={styles.item}
              aria-current={n === part ? "step" : undefined}
            >
              <span className={styles.itemNumber}>{n}</span>
              <span className={styles.itemWords}>
                <span className={styles.itemName}>{t.parts[n - 1].name}</span>
                {n === part ? null : (
                  <span className={styles.itemCaption}>
                    {t.parts[n - 1].caption}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
