"use client";

import { sampleLesson as t } from "@/site/content/sample-lesson";
import { buttonClasses } from "@/site/ui/ButtonLink";
import { ArrowRightIcon } from "@/site/ui/icons";
import styles from "./PartNav.module.css";
import { type PartNumber, partCount } from "./player";

const numbers = Array.from(
  { length: partCount },
  (_, at) => (at + 1) as PartNumber,
);

/**
 * The recording's controls, in the frame's strip: the eight parts as
 * numbered steps (a real sequence, so they keep their numbers), then
 * Previous and Next. At the last part "Start again" comes in before them, so
 * Previous and Next never move under a pointer. Whatever is pressed keeps
 * focus. At either end Previous or Next stays in the tab order, unavailable,
 * and the strip's "Part 1 of 8" or "Part 8 of 8" says why.
 */
export function PartNav({
  part,
  whereId,
  onGo,
  onPrevious,
  onNext,
  onRestart,
}: {
  part: PartNumber;
  /** The id of the words in the strip that say which part is on screen. */
  whereId: string;
  onGo: (part: PartNumber) => void;
  onPrevious: () => void;
  onNext: () => void;
  onRestart: () => void;
}) {
  const first = part === 1;
  const last = part === partCount;
  return (
    <div className={styles.nav}>
      {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
      <ol role="list" className={styles.steps} aria-label={t.controls.name}>
        {numbers.map((n) => (
          <li key={n}>
            <button
              type="button"
              className={styles.step}
              data-passed={n < part || undefined}
              aria-current={n === part ? "step" : undefined}
              aria-keyshortcuts={String(n)}
              onClick={() => onGo(n)}
            >
              {n}
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.moves}>
        {last ? (
          <button
            type="button"
            className={buttonClasses("secondary", "compact")}
            onClick={onRestart}
          >
            {t.controls.restart}
          </button>
        ) : null}
        <button
          type="button"
          className={buttonClasses("secondary", "compact")}
          aria-disabled={first || undefined}
          aria-describedby={first ? whereId : undefined}
          aria-keyshortcuts="ArrowLeft"
          onClick={first ? undefined : onPrevious}
        >
          {t.controls.previous}
        </button>
        <button
          type="button"
          className={buttonClasses("primary", "compact")}
          aria-disabled={last || undefined}
          aria-describedby={last ? whereId : undefined}
          aria-keyshortcuts="ArrowRight"
          onClick={last ? undefined : onNext}
        >
          <span>{t.controls.next}</span>
          <ArrowRightIcon />
        </button>
      </div>
    </div>
  );
}
