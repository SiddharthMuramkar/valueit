"use client";

import { createContext, useContext } from "react";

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
};

export const LinkedContext = createContext<Linked | null>(null);

/** The scope around this element, or null outside any. */
export function useLinked(): Linked | null {
  return useContext(LinkedContext);
}
