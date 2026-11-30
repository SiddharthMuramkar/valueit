"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { chrome } from "@/site/content/chrome";
import type { SiteLink } from "@/site/content/status";
import { CrossIcon, MenuIcon } from "./icons";
import { NavLink } from "./NavLink";
import styles from "./SiteMenu.module.css";
import { ThemeGroup } from "./ThemeSwitch";

const menuId = "site-menu";

type Props = {
  links: readonly SiteLink[];
  signIn: SiteLink | null;
  /** The bar's main button, shown here only when the bar has no room for it. */
  button?: SiteLink;
  /** A signed-in page's Sign out, shown here when the bar has no room for it. */
  signOut?: ReactNode;
};

function shut(menu: HTMLElement | null) {
  if (menu?.matches(":popover-open")) {
    menu.hidePopover();
  }
}

/**
 * The pages, Sign in and the theme group behind one 44px control, below a
 * 64rem header. The control opens a native popover, so it opens with
 * scripting off; Escape and a press outside close it and focus goes back to
 * the control. Script only closes it when focus leaves it or a page is
 * chosen. Choosing a theme leaves it open, with the page changing behind.
 */
export function SiteMenu({ links, signIn, button, signOut }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // A new page closes the menu, whichever way it was reached.
  useEffect(() => {
    if (pathname !== null) {
      shut(menu.current);
    }
  }, [pathname]);

  // Focus that moves on past the theme group closes it, so nothing it covers
  // can hold focus out of sight.
  useEffect(() => {
    const node = menu.current;
    if (!node) {
      return;
    }
    function onFocusOut(event: FocusEvent) {
      const next = event.relatedTarget;
      if (!(next instanceof Node)) {
        return;
      }
      if (node?.contains(next) || control.current?.contains(next)) {
        return;
      }
      shut(node);
    }
    node.addEventListener("focusout", onFocusOut);
    return () => node.removeEventListener("focusout", onFocusOut);
  }, []);

  const close = () => shut(menu.current);

  return (
    <div className={styles.nav}>
      <button
        ref={control}
        type="button"
        popoverTarget={menuId}
        aria-label={chrome.menuButton}
        className={styles.control}
      >
        <MenuIcon className={styles.open} />
        <CrossIcon className={styles.shut} />
      </button>
      <div ref={menu} id={menuId} popover="auto" className={styles.menu}>
        {/* As in the bar, the pages' navigation holds the pages alone. */}
        <nav aria-label={chrome.mainNavLabel}>
          <ul className={styles.list}>
            {links.map((link) => (
              <li key={link.href}>
                <NavLink
                  href={link.href}
                  className={styles.link}
                  onClick={close}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.belowRule}>
          {signIn && (
            <p className={styles.row}>
              <Link href={signIn.href} className={styles.link} onClick={close}>
                {signIn.label}
              </Link>
            </p>
          )}
          {button && (
            <p className={styles.whenCrowded}>
              <Link href={button.href} className={styles.link} onClick={close}>
                {button.label}
              </Link>
            </p>
          )}
          {signOut && <div className={styles.whenCrowded}>{signOut}</div>}
          <ThemeGroup name="menu-theme" className={styles.theme} />
        </div>
      </div>
    </div>
  );
}
