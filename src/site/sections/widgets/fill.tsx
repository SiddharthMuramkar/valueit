import { Fragment, type ReactNode } from "react";
import type { Result } from "./samples";

/**
 * A result template with its figures in place. Once the visitor has moved
 * something, the figures they set are strong (640).
 */
export function fill(
  { template, figures, strong = [] }: Result,
  moved: boolean,
) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    const [slot, name] = match;
    parts.push(template.slice(at, match.index));
    const figure = figures[name] ?? slot;
    parts.push(
      moved && strong.includes(name) ? (
        <strong key={name}>{figure}</strong>
      ) : (
        <Fragment key={name}>{figure}</Fragment>
      ),
    );
    at = match.index + slot.length;
  }
  parts.push(template.slice(at));
  return parts;
}
