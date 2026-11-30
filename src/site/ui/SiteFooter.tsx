import { chrome } from "@/site/content/chrome";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { status } from "@/site/content/status";
import { Container } from "./Container";
import { MarkAndWordmark } from "./Mark";
import { NavLink } from "./NavLink";
import styles from "./SiteFooter.module.css";
import { pageLinks } from "./SiteHeader";
import { ThemeGroup } from "./ThemeSwitch";
import { writtenDate } from "./written-date";

type Props = {
  /** What is open, and the day that was last true (YYYY-MM-DD). */
  statusLine?: string;
  asOf?: string;
};

/**
 * Left: the mark and the wordmark, the dated status line, the independence
 * sentence and the line that it is built for learning. From the split line:
 * the four pages, then Access and Privacy, then the theme group. The mark
 * and the wordmark are not a link here: the header's is the one link home.
 * Nor are the four pages a second navigation: the header's is the one named
 * Pages, and the footer itself is a landmark.
 */
export function SiteFooter({
  statusLine = status.line,
  asOf = status.asOf,
}: Props) {
  const accessAndPrivacy = [
    { label: chrome.footerLinks.access, href: route("access").path },
    { label: chrome.footerLinks.privacy, href: route("privacy").path },
  ];
  return (
    <footer className={styles.footer}>
      <Container className={styles.grid}>
        <div className={styles.text}>
          <p className={styles.brand}>
            <MarkAndWordmark />
          </p>
          <p>
            {statusLine}{" "}
            <span className={styles.date}>
              {chrome.asOf} <time dateTime={asOf}>{writtenDate(asOf)}</time>.
            </span>
          </p>
          <p>{shared.independence}</p>
          <p className={styles.advice}>{shared.notAdvice}</p>
        </div>
        <div className={styles.fromSplit}>
          <FooterLinks links={pageLinks} />
          <nav aria-label={chrome.footerNavLabel}>
            <FooterLinks links={accessAndPrivacy} />
          </nav>
          <ThemeGroup name="footer-theme" />
        </div>
      </Container>
    </footer>
  );
}

function FooterLinks({
  links,
}: {
  links: readonly { label: string; href: string }[];
}) {
  return (
    <ul className={styles.links}>
      {links.map((link) => (
        <li key={link.href}>
          <NavLink href={link.href} className={styles.link}>
            {link.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
