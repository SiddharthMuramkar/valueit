import type { Metadata } from "next";
import { notFound } from "@/site/content/not-found";
import { route } from "@/site/content/routes";
import { words } from "@/site/kit/words";
import { metadataBase, shareImage } from "@/site/seo/metadata";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { SiteFooter } from "@/site/ui/SiteFooter";
import { SiteHeader } from "@/site/ui/SiteHeader";
import { SkipLink } from "@/site/ui/SkipLink";
import { Split } from "@/site/ui/Split";
import { TextLink } from "@/site/ui/TextLink";
import site from "./(site)/layout.module.css";
import styles from "./not-found.module.css";

export const metadata: Metadata = {
  metadataBase,
  title: notFound.title,
  description: notFound.description,
  openGraph: {
    title: notFound.title,
    description: notFound.description,
    images: [shareImage],
  },
  twitter: { card: "summary_large_image", images: [shareImage] },
};

const sheet = words["balance-sheet"];

/**
 * One empty stack: its name, its total of 0, and its plan on the floor,
 * dashed because nothing in it is real yet.
 */
function EmptyStack({ name }: { name: string }) {
  return (
    <div className={styles.stack}>
      <p className={styles.head}>
        <span className={styles.name}>{name}</span>
        <span className={`${styles.total} amount`}>{notFound.zero}</span>
      </p>
      <div className={styles.plan} data-plan />
    </div>
  );
}

/**
 * The balance sheet fed zeros: two empty plans that still balance, flat
 * like every block. It is read as one picture.
 */
function ZeroSheet() {
  return (
    <figure
      className={styles.picture}
      role="img"
      aria-label={notFound.pictureName}
    >
      <EmptyStack name={sheet.owns} />
      <p className={`${styles.equals} amount`}>
        <span>{notFound.equals}</span>
      </p>
      <EmptyStack name={sheet.owesAndLeft} />
    </figure>
  );
}

/** Any address with nothing on it: the way home, and a balance of nothing. */
export default function NotFound() {
  return (
    <div className={site.frame}>
      <SkipLink target="main" />
      <SiteHeader />
      <main id="main" tabIndex={-1} className={site.main}>
        <Section space="tight" labelledBy="not-found-title">
          <Split second={<ZeroSheet />}>
            <Heading level={1} size="headline" id="not-found-title">
              {notFound.h1}
            </Heading>
            <Prose size="lead" quiet className={styles.sentence}>
              <p>{notFound.sentence}</p>
            </Prose>
            <ul className={styles.links}>
              <li>
                <TextLink href={route("home").path}>
                  {notFound.links.home}
                </TextLink>
              </li>
              <li>
                <TextLink href={route("sampleLesson").path}>
                  {notFound.links.lesson}
                </TextLink>
              </li>
            </ul>
          </Split>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
