import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import look from "@/site/ui/ButtonLink.module.css";

/**
 * "primary" is the ink fill, for the main action of a view. "secondary" is an
 * edge, for any other action ("outline" is its older name). "quiet" is a wash.
 */
type Variant = "primary" | "secondary" | "outline" | "quiet";

/** "regular" is 44px; "compact" is 36px to see and 44px to press. */
type Size = "regular" | "compact";

const strengths: Record<Variant, string | undefined> = {
  primary: look.primary,
  secondary: look.outline,
  outline: look.outline,
  quiet: look.quiet,
};

/**
 * Every action's look, for a button or a link that should look like one: the
 * one the site's buttons wear, from src/site/ui/ButtonLink.module.css
 * (docs/design-spec.md §6.1).
 */
export function buttonLook(
  variant: Variant = "primary",
  size: Size = "regular",
) {
  return cn(look.button, strengths[variant], look[size]);
}

type Props = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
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
      className={cn(buttonLook(variant, size), className)}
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
