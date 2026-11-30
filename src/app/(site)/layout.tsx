import type { ReactNode } from "react";
import { SiteFooter } from "@/site/ui/SiteFooter";
import { SiteHeader } from "@/site/ui/SiteHeader";
import { SkipLink } from "@/site/ui/SkipLink";
import styles from "./layout.module.css";

/** The public pages are built once, with no environment variables. */
export const dynamic = "error";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <SkipLink target="main" />
      <SiteHeader />
      <main id="main" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
