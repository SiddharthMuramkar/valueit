import { chrome } from "@/site/content/chrome";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { status } from "@/site/content/status";
import { Container } from "./Container";
import { NavLink } from "./NavLink";
import styles from "./SiteFooter.module.css";
import { writtenDate } from "./written-date";

type Props = {
  /** What is open, and the day that was last true (YYYY-MM-DD). */
  statusLine?: string;
  asOf?: string;
};

/**
 * Left: the dated status line, the independence sentence and the line that
 * it is built for learning. On the split line: Access and Privacy.
 */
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
        <div className={styles.text}>
          <p>
            {statusLine}{" "}
            <span className={styles.date}>
              {chrome.asOf} <time dateTime={asOf}>{writtenDate(asOf)}</time>.
            </span>
          </p>
          <p>{shared.independence}</p>
          <p className={styles.advice}>{shared.notAdvice}</p>
        </div>
        <nav aria-label={chrome.footerNavLabel} className={styles.nav}>
          <ul className={styles.links}>
            {links.map((link) => (
              <li key={link.href}>
                <NavLink href={link.href} className={styles.link}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
