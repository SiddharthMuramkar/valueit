import type { CSSProperties } from "react";

/** CSS custom properties that carry data, as an inline style. Nothing else goes inline. */
export function vars(
  values: Readonly<Record<`--${string}`, number | string>>,
): CSSProperties {
  return values as CSSProperties;
}
