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
 * focus.
 */
export function PartNav({
  part,
  onGo,
  onPrevious,
  onNext,
  onRestart,
}: {
  part: PartNumber;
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
              data-at={n < part ? "before" : n > part ? "after" : undefined}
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
          aria-keyshortcuts="ArrowLeft"
          onClick={first ? undefined : onPrevious}
        >
          {t.controls.previous}
        </button>
        <button
          type="button"
          className={buttonClasses("primary", "compact")}
          aria-disabled={last || undefined}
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
