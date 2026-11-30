import { about } from "@/site/content/about";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import styles from "./AboutOpening.module.css";

/** The h1, then the lit object: the opening paragraph at the headline step. */
export function AboutOpening() {
  return (
    <Section space="tight" labelledBy="about-title">
      <Heading level={1} size="title" id="about-title">
        {about.h1}
      </Heading>
      <p className={styles.opening}>{about.opening}</p>
    </Section>
  );
}
