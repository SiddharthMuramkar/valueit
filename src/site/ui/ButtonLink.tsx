import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./ButtonLink.module.css";
import { leavesTheSite, OutsideSiteMark } from "./TextLink";

/**
 * How strongly an action asks. "primary" is the ink fill, for the main action
 * of a view: at most one regular one in view. "secondary" is an edge, for any
 * other action ("outline" is its older name). "quiet" is a wash.
 */
export type ButtonStrength = "primary" | "secondary" | "outline" | "quiet";

/** "compact" is 36px to see and 44px to press, as in the header; "regular" is 44px. */
export type ButtonSize = "regular" | "compact";

const strengths: Record<ButtonStrength, string | undefined> = {
  primary: styles.primary,
  secondary: styles.outline,
  outline: styles.outline,
  quiet: styles.quiet,
};

/**
 * The one button look (docs/design-spec.md §6.1), for a link or a button: the
 * site's links that look like buttons and the shared Button both wear it.
 */
export function buttonClasses(
  strength: ButtonStrength = "primary",
  size: ButtonSize = "regular",
): string {
  return cn(styles.button, strengths[strength], styles[size]);
}

type Props = {
  href: string;
  children: ReactNode;
  variant?: ButtonStrength;
  size?: ButtonSize;
  /**
   * An icon drawn after the words. Never an arrow: an arrow means a step
   * forward in the Lesson, or a link out of the site, which draws its own.
   */
  icon?: ReactNode;
  className?: string;
};

/** A link that looks like a button, for the step a visitor should take. */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "regular",
  icon,
  className,
}: Props) {
  const look = cn(buttonClasses(variant, size), className);
  if (leavesTheSite(href)) {
    return (
      <a href={href} rel="noopener" className={look}>
        <span>{children}</span>
        <OutsideSiteMark />
      </a>
    );
  }
  return (
    <Link href={href} className={look}>
      <span>{children}</span>
      {icon}
    </Link>
  );
}
