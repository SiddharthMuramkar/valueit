import { privacy } from "@/site/content/privacy";
import { PrivacyLedger } from "@/site/sections/privacy/PrivacyLedger";
import { pageMetadata } from "@/site/seo/metadata";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./page.module.css";

export const metadata = pageMetadata("privacy");

export default function PrivacyPage() {
  return (
    <>
      <Section space="tight" labelledBy="privacy-title">
        <Heading level={1} size="headline" id="privacy-title">
          {privacy.h1}
        </Heading>
        <Prose size="lead" quiet className={styles.lead}>
          <p>{privacy.lead}</p>
        </Prose>
        <Prose size="lead" className={styles.aiLine}>
          <p>{privacy.aiLine}</p>
          <p>{privacy.webLine}</p>
        </Prose>
        <p className={styles.openai}>
          <TextLink href={privacy.openaiLink.href}>
            {privacy.openaiLink.label}
          </TextLink>
        </p>
        <PrivacyLedger rows={privacy.rows} />
      </Section>

      <Section labelledBy="privacy-undecided" className={styles.last}>
        <Heading level={2} size="title" id="privacy-undecided">
          {privacy.undecided.h2}
        </Heading>
        <Prose className={styles.undecided}>
          <p>{privacy.undecided.body}</p>
          <p>{privacy.contact}</p>
        </Prose>
        <p className={styles.updated}>{privacy.updated}</p>
      </Section>
    </>
  );
}
