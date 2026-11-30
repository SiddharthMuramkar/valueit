import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./ButtonLink.module.css";

type Props = {
  href: string;
  children: ReactNode;
  /**
   * "primary" is the accent fill: at most one in view, outside stages.
   * "outline" is an edge border; "quiet" is the older name for it.
   */
  variant?: "primary" | "outline" | "quiet";
  /** "compact" is 36px to see and 44px to press, as in the header; "regular" is 44px. */
  size?: "regular" | "compact";
  /** An icon drawn after the words, such as <ArrowRightIcon />. */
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
  return (
    <Link
      href={href}
      className={cn(
        styles.button,
        variant === "primary" ? styles.primary : styles.outline,
        styles[size],
        className,
      )}
    >
      <span>{children}</span>
      {icon}
    </Link>
  );
}
