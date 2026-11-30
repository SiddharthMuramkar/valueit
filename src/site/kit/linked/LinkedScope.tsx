"use client";

import { type ReactNode, useMemo, useState } from "react";
import { type Linked, LinkedContext } from "./context";

/**
 * Words and Widgets inside one scope are one teacher: pressing a Term lights
 * the amounts it names in every Widget inside the same scope. It adds no
 * element of its own.
 */
export function LinkedScope({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  const linked = useMemo<Linked>(
    () => ({
      active,
      toggle: (key) => setActive((now) => (now === key ? null : key)),
      clear: () => setActive(null),
    }),
    [active],
  );
  return <LinkedContext value={linked}>{children}</LinkedContext>;
}
