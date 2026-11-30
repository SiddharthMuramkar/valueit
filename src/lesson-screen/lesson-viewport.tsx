"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** iPad Safari keeps its layout viewport when the keyboard covers the screen. */
export function LessonViewport({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const screen = frame.current;
    if (!viewport || !screen) return;
    const fitVisibleScreen = () => {
      // At ordinary zoom, Safari covers a part of the layout viewport with the keyboard.
      const covered =
        viewport.scale === 1 && viewport.height < window.innerHeight - 1;
      screen.style.setProperty("--keyboard", covered ? "open" : "closed");
      if (covered) {
        screen.style.height = `${viewport.height}px`;
        screen.style.top = `${viewport.offsetTop}px`;
      } else {
        screen.style.removeProperty("height");
        screen.style.removeProperty("top");
      }
    };
    fitVisibleScreen();
    viewport.addEventListener("resize", fitVisibleScreen);
    viewport.addEventListener("scroll", fitVisibleScreen);
    return () => {
      viewport.removeEventListener("resize", fitVisibleScreen);
      viewport.removeEventListener("scroll", fitVisibleScreen);
    };
  }, []);
  return (
    <div
      ref={frame}
      className="lesson-screen fixed inset-x-0 top-0 grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
    >
      {children}
    </div>
  );
}
