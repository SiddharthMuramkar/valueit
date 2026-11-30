import Link from "next/link";
import { chrome } from "@/site/content/chrome";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { status } from "@/site/content/status";
import { Container } from "./Container";
import styles from "./SiteFooter.module.css";
import { writtenDate } from "./written-date";

type Props = {
  /** What is open, and the day that was last true (YYYY-MM-DD). */
  statusLine?: string;
  asOf?: string;
};

/** The dated status line, the independence sentence, and the small print. */
export function SiteFooter({
  statusLine = status.line,
  asOf = status.asOf,
}: Props) {
  const links = [
    { label: chrome.footerLinks.access, href: route("access").path },
    { label: chrome.footerLinks.privacy, href: route("privacy").path },
  ];
  return (
    <footer className={styles.footer}>
      <Container className={styles.grid}>
        <p className={styles.status}>
          <span className={styles.line}>{statusLine}</span>{" "}
          <span className={styles.date}>
            {chrome.asOf} <time dateTime={asOf}>{writtenDate(asOf)}</time>.
          </span>
        </p>
        <div className={styles.small}>
          <p>{shared.independence}</p>
          <p className={styles.advice}>{shared.notAdvice}</p>
        </div>
        <nav aria-label={chrome.footerNavLabel} className={styles.nav}>
          <ul className={styles.links}>
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={styles.link}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
