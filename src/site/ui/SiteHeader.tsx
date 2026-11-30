import Link from "next/link";
import { chrome } from "@/site/content/chrome";
import { navRoutes, type SiteRoute } from "@/site/content/routes";
import { accessButton, type SiteLink, signInLink } from "@/site/content/status";
import { ButtonLink } from "./ButtonLink";
import { Container } from "./Container";
import { NavLink } from "./NavLink";
import styles from "./SiteHeader.module.css";
import { SiteMenu } from "./SiteMenu";

type Props = {
  links?: readonly SiteRoute[];
  /** The quiet link for a Student who already has access; null hides it. */
  signIn?: SiteLink | null;
  /** The main button, the only blue in the bar. */
  button?: SiteLink;
};

/**
 * Sticky, 64px (56px below a 64rem header). The wordmark sits on the gutter,
 * the pages start on the split line, Sign in and the button end on the
 * gutter. Below 64rem the pages and Sign in move behind the menu control.
 */
export function SiteHeader({
  links = navRoutes,
  signIn = signInLink,
  button = accessButton,
}: Props) {
  const pages: SiteLink[] = links.map((link) => ({
    label: link.nav ?? link.title,
    href: link.path,
  }));
  return (
    <header className={styles.header}>
      <Container className={styles.bar}>
        <Link href="/" className={styles.wordmark}>
          {chrome.wordmark}
        </Link>
        <div className={styles.end}>
          <nav aria-label={chrome.mainNavLabel} className={styles.nav}>
            <ul className={styles.links}>
              {pages.map((page) => (
                <li key={page.href}>
                  <NavLink href={page.href} className={styles.link}>
                    {page.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          {signIn && (
            <Link href={signIn.href} className={styles.signIn}>
              {signIn.label}
            </Link>
          )}
          <ButtonLink
            href={button.href}
            size="compact"
            className={styles.button}
          >
            {button.label}
          </ButtonLink>
          <SiteMenu links={pages} signIn={signIn} button={button} />
        </div>
      </Container>
    </header>
  );
}
