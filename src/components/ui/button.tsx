import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import {
  type ButtonSize,
  type ButtonStrength,
  buttonClasses,
} from "@/site/ui/ButtonLink";
import look from "@/site/ui/ButtonLink.module.css";

/**
 * Every action's look, for a button or a link that should look like one: the
 * one the site's buttons wear (docs/design-spec.md §6.1).
 */
export const buttonLook = buttonClasses;

type Props = ComponentProps<"button"> & {
  variant?: ButtonStrength;
  size?: ButtonSize;
  /**
   * Waiting on what it started, as Send does for its reply: the words stay,
   * the button is unavailable, and the thinking mark stands before them.
   * The page ignores presses meanwhile.
   */
  busy?: boolean;
};

export function Button({
  className,
  variant,
  size,
  busy = false,
  children,
  ...props
}: Props) {
  return (
    <button
      data-slot="button"
      className={cn(buttonClasses(variant, size), className)}
      {...props}
      aria-disabled={busy || props["aria-disabled"]}
    >
      {busy && (
        <span className={look.mark} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      )}
      {children}
    </button>
  );
}
