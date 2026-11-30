"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { type Linked, LinkedContext } from "./context";

/**
 * Words and Widgets inside one scope are one teacher: pressing a Term lights
 * the amounts it names in every Widget inside the same scope, and focus or a
 * pointer on it lights them while it stays. Escape lets go. It adds no
 * element of its own.
 */
export function LinkedScope({ children }: { children: ReactNode }) {
  const [pressed, setPressed] = useState<string | null>(null);
  const [previewed, setPreviewed] = useState<string | null>(null);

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
    }),
    [pressed, previewed],
  );
  return <LinkedContext value={linked}>{children}</LinkedContext>;
}
