"use client";

import { createContext, useContext, useEffect } from "react";

export type Linked = {
  /** The key lit in this scope now: the word in hand, else the pressed one. */
  active: string | null;
  /** The key a word holds pressed until it is pressed again or Escape. */
  pressed: string | null;
  /** Press this key, or let go of it if it is the one pressed. */
  toggle: (key: string) => void;
  /** Light a key while a word has focus or the pointer; null when it leaves. */
  preview: (key: string | null) => void;
  /** Let go of everything. */
  clear: () => void;
  /**
   * The keys whose words light because a block they name is pointed at in a
   * Widget. Empty while no block is pointed at.
   */
  wordsLit: ReadonlySet<string>;
  /** Light the words for these keys; null lets them go. */
  lightWords: (keys: ReadonlySet<string> | null) => void;
};

export const LinkedContext = createContext<Linked | null>(null);

/** The scope around this element, or null outside any. */
export function useLinked(): Linked | null {
  return useContext(LinkedContext);
}

/**
 * Light the words for `keys` anywhere in the scope while they are given, and
 * let them go once they are not. One string stands for the keys, so the
 * words change when the keys do, not each time the caller draws.
 */
export function useLightWords(keys: ReadonlySet<string>): void {
  const lightWords = useLinked()?.lightWords;
  const named = [...keys].sort().join("\n");
  useEffect(() => {
    if (!lightWords || named === "") return;
    lightWords(new Set(named.split("\n")));
    return () => lightWords(null);
  }, [lightWords, named]);
}
