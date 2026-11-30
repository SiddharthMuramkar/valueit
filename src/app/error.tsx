"use client";

import { cn } from "@/lib/utils";
import { errorPage } from "@/site/content/error-page";
import { route } from "@/site/content/routes";
import look from "@/site/ui/ButtonLink.module.css";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { SiteFooter } from "@/site/ui/SiteFooter";
import { SiteHeader } from "@/site/ui/SiteHeader";
import { SkipLink } from "@/site/ui/SkipLink";
import { TextLink } from "@/site/ui/TextLink";
import site from "./(site)/layout.module.css";
import styles from "./error.module.css";

type Props = {
  /** What was thrown. Nothing of it is shown. */
  error: unknown;
  /** Asks for the page again. */
  retry: () => void;
};

/**
 * A page that failed: what happened, then two ways on. This replaces the
 * site's layout along with the page, so it draws the frame itself, as Not
 * found does.
 */
export default function ErrorPage({ retry }: Props) {
  return (
    <div className={site.frame}>
      <SkipLink target="main" />
      <SiteHeader />
      <main id="main" tabIndex={-1} className={site.main}>
        <Section space="tight" labelledBy="error-title">
          <Heading level={1} size="headline" id="error-title">
            {errorPage.h1}
          </Heading>
          <Prose size="lead" quiet className={styles.sentence}>
            <p>{errorPage.sentence}</p>
          </Prose>
          <div className={styles.ways}>
            {/* The secondary look, from the stylesheet every button follows. */}
            <button
              type="button"
              className={cn(
                look.button,
                look.outline,
                look.regular,
                styles.retry,
              )}
              onClick={retry}
            >
              {errorPage.retry}
            </button>
            <TextLink href={route("home").path} className={styles.home}>
              {errorPage.home}
            </TextLink>
          </div>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
