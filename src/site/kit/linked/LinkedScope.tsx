"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { type Linked, LinkedContext } from "./context";

const nothing: ReadonlySet<string> = new Set();

/**
 * Words and Widgets inside one scope are one teacher: pressing a Term lights
 * the amounts it names in every Widget inside the same scope, and focus or a
 * pointer on it lights them while it stays. Pointing at a block in a Widget
 * lights the words for it in turn. Escape lets go. It adds no element of its
 * own.
 */
export function LinkedScope({ children }: { children: ReactNode }) {
  const [pressed, setPressed] = useState<string | null>(null);
  const [previewed, setPreviewed] = useState<string | null>(null);
  const [wordsLit, setWordsLit] = useState<ReadonlySet<string>>(nothing);
  const lightWords = useCallback(
    (keys: ReadonlySet<string> | null) => setWordsLit(keys ?? nothing),
    [],
  );

  useEffect(() => {
    if (pressed === null && previewed === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPressed(null);
      setPreviewed(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pressed, previewed]);

  const linked = useMemo<Linked>(
    () => ({
      active: previewed ?? pressed,
      pressed,
      toggle: (key) => {
        setPressed((now) => (now === key ? null : key));
        setPreviewed(null);
      },
      preview: setPreviewed,
      clear: () => {
        setPressed(null);
        setPreviewed(null);
      },
      wordsLit,
      lightWords,
    }),
    [pressed, previewed, wordsLit, lightWords],
  );
  return <LinkedContext value={linked}>{children}</LinkedContext>;
}
