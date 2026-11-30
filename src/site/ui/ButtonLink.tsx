import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { chrome } from "@/site/content/chrome";
import styles from "./ButtonLink.module.css";
import { ArrowUpRightIcon } from "./icons";
import { leavesTheSite } from "./TextLink";

type Props = {
  href: string;
  children: ReactNode;
  /**
   * "primary" is the ink fill, for the main action of a view: at most one
   * regular one in view. "secondary" is an edge, for any other action
   * ("outline" is its older name). "quiet" is a wash.
   */
  variant?: "primary" | "secondary" | "outline" | "quiet";
  /** "compact" is 36px to see and 44px to press, as in the header; "regular" is 44px. */
  size?: "regular" | "compact";
  /**
   * An icon drawn after the words. Never an arrow: an arrow means a step
   * forward in the Lesson, or a link out of the site, which draws its own.
   */
  icon?: ReactNode;
  className?: string;
};

const strengths = {
  primary: styles.primary,
  secondary: styles.outline,
  outline: styles.outline,
  quiet: styles.quiet,
} as const;

/** A link that looks like a button, for the step a visitor should take. */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "regular",
  icon,
  className,
}: Props) {
  const look = cn(styles.button, strengths[variant], styles[size], className);
  if (leavesTheSite(href)) {
    return (
      <a href={href} rel="noopener" className={look}>
        <span>{children}</span>
        <ArrowUpRightIcon />
        <span className="sr-only"> {chrome.outsideLink}</span>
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
