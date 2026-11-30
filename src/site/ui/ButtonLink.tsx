import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./ButtonLink.module.css";

type Props = {
  href: string;
  children: ReactNode;
  /** "primary" is the accent fill, used once per view; "quiet" is outlined. */
  variant?: "primary" | "quiet";
  /** "compact" for the header; "regular" in a page. */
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
      className={cn(styles.button, styles[variant], styles[size], className)}
    >
      <span>{children}</span>
      {icon}
    </Link>
  );
}
