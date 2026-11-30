import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { chrome } from "@/site/content/chrome";
import { ArrowUpRightIcon } from "./icons";
import styles from "./TextLink.module.css";

type Props = {
  href: string;
  children: ReactNode;
  className?: string;
};

/** A link to another site, which says so with the north-east arrow. */
export function leavesTheSite(href: string): boolean {
  return /^https?:\/\//.test(href);
}

/**
 * After the words of a link that leaves the site: the north-east arrow, and
 * "(another site)" for a screen reader.
 */
export function OutsideSiteMark({ className }: { className?: string }) {
  return (
    <>
      <ArrowUpRightIcon className={className} />
      <span className="sr-only"> {chrome.outsideLink}</span>
    </>
  );
}

/** A link inside running text: ink, underlined in the edge colour. */
export function TextLink({ href, children, className }: Props) {
  if (leavesTheSite(href)) {
    return (
      <a href={href} rel="noopener" className={cn(styles.link, className)}>
        {children}
        <OutsideSiteMark className={styles.outside} />
      </a>
    );
  }
  return (
    <Link href={href} className={cn(styles.link, className)}>
      {children}
    </Link>
  );
}
