"use client";

import { useEffect, useRef, useState } from "react";
import { widgetsPage } from "@/site/content/widgets";
import styles from "./IndexBar.module.css";
import { type RowSeen, sampleInView } from "./in-view";
import { sampleOrder } from "./samples";

/** Where the bar ends while it sticks: the header's height and its own. */
function lineUnder(room: HTMLElement): number {
  const top = Number.parseFloat(getComputedStyle(room).insetBlockStart);
  return (Number.isNaN(top) ? 0 : top) + room.offsetHeight;
}

/**
 * The seven samples in a slim bar that sticks under the header from a 64rem
 * page, once the opening has scrolled away, and marks the sample in view.
 * IntersectionObservers watch the rows, never the scroll: one sees which row
 * crosses the line under the bar, one whether the last row is in view whole.
 * Until they have seen the page, the bar stays out of sight and marks none.
 */
export function IndexBar() {
  const room = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const element = room.current;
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
    let lastWhole = false;
    const update = () => setCurrent(sampleInView(seen, order, line, lastWhole));

    // A 1px band at the line under the bar: the row that crosses it is the
    // one in view. The band moves with the window's height, so it is drawn
    // again when the window changes.
    let crossings: IntersectionObserver | undefined;
    const watchCrossings = () => {
      crossings?.disconnect();
      line = lineUnder(element);
      const below = Math.max(
        0,
        document.documentElement.clientHeight - line - 1,
      );
      crossings = new IntersectionObserver(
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
      for (const row of rows) crossings.observe(row);
    };

    const whole = new IntersectionObserver(
      ([entry]) => {
        lastWhole = entry.intersectionRatio >= 0.999;
        update();
      },
      { threshold: 1 },
    );

    watchCrossings();
    whole.observe(lastRow);
    window.addEventListener("resize", watchCrossings);
    return () => {
      crossings?.disconnect();
      whole.disconnect();
      window.removeEventListener("resize", watchCrossings);
    };
  }, []);

  // The room is what sticks, so the page never moves when the bar shows.
  return (
    <div ref={room} className={styles.room}>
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
