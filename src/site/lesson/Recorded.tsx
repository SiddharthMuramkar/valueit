"use client";

import type { ReactNode } from "react";
import { Term } from "@/site/kit/linked/Term";

const coloured = /\[([^\]]+)\]\{(\w+)\}/g;

/**
 * Recorded words with their coloured words drawn as Terms: `[Maya]{equity}`
 * becomes "Maya" in Left for Maya's colour, lighting its block in the scope.
 */
export function Recorded({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let from = 0;
  for (const found of text.matchAll(coloured)) {
    const at = found.index ?? 0;
    if (at > from) out.push(text.slice(from, at));
    out.push(
      <Term key={`${at}-${found[2]}`} k={found[2]}>
        {found[1]}
      </Term>,
    );
    from = at + found[0].length;
  }
  if (from < text.length) out.push(text.slice(from));
  return <>{out}</>;
}
