"use client";

import { useEffect, useRef, useState } from "react";
import { widgetsPage } from "@/site/content/widgets";
import styles from "./IndexBar.module.css";
import { type RowSeen, sampleInView } from "./in-view";
import { sampleOrder } from "./samples";

/** Where the bar ends while it sticks: the header's height and its own. */
function lineUnder(stickyRoom: HTMLElement): number {
  const top = Number.parseFloat(getComputedStyle(stickyRoom).insetBlockStart);
  return (Number.isNaN(top) ? 0 : top) + stickyRoom.offsetHeight;
}

/**
 * The seven samples in a slim bar that sticks under the header from a 64rem
 * page, once the opening has scrolled away, and marks the sample in view.
 * IntersectionObservers watch the rows, never the scroll: one sees which row
 * crosses the line under the bar, one whether the last row is in view whole.
 * Until they have seen the page, the bar stays out of sight and marks none.
 */
export function IndexBar() {
  const stickyRoom = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const element = stickyRoom.current;
    if (!element) return;
    const order = sampleOrder.map(({ anchor }) => anchor);
    const rows = order.flatMap((anchor) => {
      const row = document.getElementById(anchor);
      return row ? [row] : [];
    });
    const lastRow = rows.at(-1);
    if (!lastRow) return;
    const seen = new Map<string, RowSeen>();
    let line = 0;
    let lastRowWhole = false;
    const update = () =>
      setCurrent(sampleInView(seen, order, line, lastRowWhole));

    // A 1px band at the line under the bar: the row that crosses it is the
    // one in view. The band moves with the window's height, so it is drawn
    // again when the window changes.
    let crossingWatcher: IntersectionObserver | undefined;
    const watchCrossings = () => {
      crossingWatcher?.disconnect();
      line = lineUnder(element);
      const below = Math.max(
        0,
        document.documentElement.clientHeight - line - 1,
      );
      crossingWatcher = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            seen.set(entry.target.id, {
              crossing: entry.isIntersecting,
              top: entry.boundingClientRect.top,
            });
          }
          update();
        },
        { rootMargin: `-${line}px 0px -${below}px 0px` },
      );
      for (const row of rows) crossingWatcher.observe(row);
    };

    const lastRowWatcher = new IntersectionObserver(
      ([entry]) => {
        lastRowWhole = entry.intersectionRatio >= 0.999;
        update();
      },
      { threshold: 1 },
    );

    watchCrossings();
    lastRowWatcher.observe(lastRow);
    window.addEventListener("resize", watchCrossings);
    return () => {
      crossingWatcher?.disconnect();
      lastRowWatcher.disconnect();
      window.removeEventListener("resize", watchCrossings);
    };
  }, []);

  // The sticky room keeps the bar's place, so the page never moves when the
  // bar shows in it.
  return (
    <div ref={stickyRoom} className={styles.stickyRoom}>
      <nav
        aria-label={widgetsPage.h1}
        className={styles.bar}
        data-index-bar=""
        data-shown={current !== null || undefined}
      >
        <ol className={styles.list}>
          {sampleOrder.map(({ key, anchor }) => (
            <li key={key}>
              <a
                href={`#${anchor}`}
                className={styles.link}
                aria-current={current === anchor ? "location" : undefined}
              >
                {widgetsPage[key].name}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
