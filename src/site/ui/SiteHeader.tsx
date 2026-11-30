import Link from "next/link";
import { chrome } from "@/site/content/chrome";
import { navRoutes, type SiteRoute } from "@/site/content/routes";
import { accessButton, type SiteLink, signInLink } from "@/site/content/status";
import { ButtonLink } from "./ButtonLink";
import { Container } from "./Container";
import { NavLink } from "./NavLink";
import styles from "./SiteHeader.module.css";

type Props = {
  links?: readonly SiteRoute[];
  /** The quiet link for a Student who already has access; null hides it. */
  signIn?: SiteLink | null;
  /** The main button, the only blue in the bar. */
  button?: SiteLink;
};

/**
 * Wordmark, the pages, Sign in and the main button. On a phone the pages
 * drop to a second row; nothing folds away, so it all works without script.
 */
export function SiteHeader({
  links = navRoutes,
  signIn = signInLink,
  button = accessButton,
}: Props) {
  return (
    <header className={styles.header}>
      <Container className={styles.bar}>
        <Link href="/" className={styles.wordmark}>
          {chrome.wordmark}
        </Link>
        <nav aria-label={chrome.mainNavLabel} className={styles.nav}>
          <ul className={styles.links}>
            {links.map((link) => (
              <li key={link.key}>
                <NavLink href={link.path} className={styles.link}>
                  {link.nav ?? link.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.actions}>
          {signIn && (
            <Link href={signIn.href} className={styles.signIn}>
              {signIn.label}
            </Link>
          )}
          <ButtonLink href={button.href} size="compact">
            {button.label}
          </ButtonLink>
        </div>
      </Container>
    </header>
  );
}
