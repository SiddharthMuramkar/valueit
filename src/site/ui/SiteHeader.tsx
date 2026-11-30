import Link from "next/link";
import type { ReactNode } from "react";
import { chrome } from "@/site/content/chrome";
import { navRoutes } from "@/site/content/routes";
import { accessButton, type SiteLink, signInLink } from "@/site/content/status";
import { ButtonLink } from "./ButtonLink";
import { Container } from "./Container";
import { MarkAndWordmark } from "./Mark";
import { NavLink } from "./NavLink";
import styles from "./SiteHeader.module.css";
import { SiteMenu } from "./SiteMenu";
import { ThemeButton } from "./ThemeSwitch";

/** The pages the header and footer link, by their short names. */
export const pageLinks: readonly SiteLink[] = navRoutes.map((page) => ({
  label: page.nav ?? page.title,
  href: page.path,
}));

type Props = {
  links?: readonly SiteLink[];
  /** The quiet link for a Student who already has access; null hides it. */
  signIn?: SiteLink | null;
  /** The main button, the one filled button in the bar. */
  button?: SiteLink;
  /**
   * On a signed-in page: Sign out, which takes the place of Sign in and the
   * main button.
   */
  signOut?: ReactNode;
};

/**
 * Sticky, 64px (56px below a 64rem header). The mark and the wordmark are one
 * link home, with the pages beside them; the theme button, Sign in and the
 * button end the bar. Below 64rem the bar holds the button, the theme button
 * and Menu, and the pages and Sign in move into the menu.
 *
 * The theme button sits before Sign in in a wide bar and after the button in
 * a narrow one, so it is drawn in both places and CSS shows one: the order of
 * the keyboard is then always the order on screen.
 */
export function SiteHeader({
  links = pageLinks,
  signIn = signInLink,
  button = accessButton,
  signOut,
}: Props) {
  const shownSignIn = signOut ? null : signIn;
  return (
    <header className={styles.header}>
      <Container className={styles.bar}>
        <Link href="/" className={styles.home}>
          <MarkAndWordmark />
        </Link>
        <nav aria-label={chrome.mainNavLabel} className={styles.nav}>
          <ul className={styles.links}>
            {links.map((page) => (
              <li key={page.href}>
                <NavLink href={page.href} className={styles.link}>
                  {page.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.end}>
          <ThemeButton className={styles.themeWide} />
          {shownSignIn && (
            <Link href={shownSignIn.href} className={styles.signIn}>
              {shownSignIn.label}
            </Link>
          )}
          {signOut ? (
            <div className={styles.mainAction}>{signOut}</div>
          ) : (
            <ButtonLink
              href={button.href}
              size="compact"
              className={styles.mainAction}
            >
              {button.label}
            </ButtonLink>
          )}
          <ThemeButton className={styles.themeNarrow} />
          <SiteMenu
            links={links}
            signIn={shownSignIn}
            button={signOut ? undefined : button}
            signOut={signOut}
          />
        </div>
      </Container>
    </header>
  );
}
