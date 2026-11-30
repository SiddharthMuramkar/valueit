"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./StickyColumn.module.css";

/**
 * Whether a column this tall, stopped this far below the top of the window,
 * ends inside it. One that does not would hide its own end while it stays in
 * view, so it scrolls with the page instead.
 */
export function fitsInWindow(
  height: number,
  top: number,
  windowHeight: number,
): boolean {
  return top + height <= windowHeight;
}

type Props = {
  children: ReactNode;
  /** Its place in the row: a Split's column, a section's text. */
  className?: string;
};

/**
 * A column that stays in view beside its neighbour from a 64rem page,
 * stopping --sticky-top under the top of the window, but only while it fits
 * there whole. The browser measures it, so it sticks once it is known to fit
 * (data-fits); the page as built never claims it does.
 */
export function StickyColumn({ children, className }: Props) {
  const column = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);

  useEffect(() => {
    const element = column.current;
    if (!element) return;
    const measure = () => {
      const top = Number.parseFloat(getComputedStyle(element).insetBlockStart);
      setFits(
        fitsInWindow(
          element.offsetHeight,
          Number.isNaN(top) ? 0 : top,
          document.documentElement.clientHeight,
        ),
      );
    };
    measure();
    // Its own height changes with its words and its width; the window's
    // height changes on its own.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div
      ref={column}
      className={cn(styles.column, className)}
      data-sticky=""
      data-fits={fits ? "" : undefined}
    >
      {children}
    </div>
  );
}
