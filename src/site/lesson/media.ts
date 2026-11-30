"use client";

import { useSyncExternalStore } from "react";

type Subscribe = (change: () => void) => () => void;
const subscribers = new Map<string, Subscribe>();

/** One stable subscribe function per query, so React subscribes once. */
function subscribeTo(query: string): Subscribe {
  let subscribe = subscribers.get(query);
  if (!subscribe) {
    subscribe = (change) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", change);
      return () => list.removeEventListener("change", change);
    };
    subscribers.set(query, subscribe);
  }
  return subscribe;
}

/**
 * Whether a media query matches, read in the browser; the server and the
 * first render say `onServer`, so hydration matches.
 */
export function useMedia(query: string, onServer = false): boolean {
  return useSyncExternalStore(
    subscribeTo(query),
    () => window.matchMedia(query).matches,
    () => onServer,
  );
}

/** The page's one break: below it, everything stacks and Widgets lie down. */
export const narrowQuery = "(width < 64rem)";
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export function motionAllowed(): boolean {
  return !window.matchMedia(reducedMotionQuery).matches;
}
