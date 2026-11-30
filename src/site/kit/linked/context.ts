"use client";

import { createContext, useContext } from "react";

export type Linked = {
  /** The key a Term has lit in this scope, or null. */
  active: string | null;
  /** Light this key, or put it out if it is the one lit. */
  toggle: (key: string) => void;
  clear: () => void;
};

export const LinkedContext = createContext<Linked | null>(null);

/** The scope around this element, or null outside any. */
export function useLinked(): Linked | null {
  return useContext(LinkedContext);
}
