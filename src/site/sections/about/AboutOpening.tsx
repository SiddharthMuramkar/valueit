import { about } from "@/site/content/about";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import styles from "./AboutOpening.module.css";

/** The h1, then the opening paragraph as a statement, a step below it. */
export function AboutOpening() {
  return (
    <Section space="tight" labelledBy="about-title">
      <Heading level={1} size="headline" id="about-title">
        {about.h1}
      </Heading>
      <p className={styles.opening}>{about.opening}</p>
    </Section>
  );
}
