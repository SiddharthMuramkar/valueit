import type { ReactNode } from "react";
import site from "@/app/(site)/layout.module.css";
import type { SiteLink } from "@/site/content/status";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SkipLink } from "./SkipLink";

type Props = {
  children: ReactNode;
  /** The pages the header links: the public pages unless a page names its own. */
  links?: readonly SiteLink[];
  /**
   * Sign out, on a signed-in page. It takes the place of Sign in and the
   * access button, so this is the signed-in pages' frame.
   */
  signOut?: ReactNode;
};

/**
 * The frame every page sits in: the skip link first, the header, the page in
 * <main>, the footer. The public pages get it from their layout; a signed-in
 * page draws it itself, with its Sign out.
 */
export function SiteFrame({ children, links, signOut }: Props) {
  return (
    <div className={site.frame}>
      <SkipLink target="main" />
      <SiteHeader links={links} signOut={signOut} />
      <main id="main" tabIndex={-1} className={site.main}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
