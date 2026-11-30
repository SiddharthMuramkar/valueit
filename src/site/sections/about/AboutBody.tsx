import { about } from "@/site/content/about";
import { route } from "@/site/content/routes";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./AboutBody.module.css";
import { Colophon } from "./Colophon";

const sampleLesson = route("sampleLesson");

/**
 * The body in the first person; the colophon from the split line. The
 * independence sentence is the footer's, just below: never printed twice.
 */
export function AboutBody() {
  return (
    <Section>
      <Split align="stretch" second={<Colophon className={styles.colophon} />}>
        <Prose>
          {about.body.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
        </Prose>
        <div className={styles.links}>
          <ButtonLink href={accessButton.href} variant="outline">
            {accessButton.label}
          </ButtonLink>
          <TextLink href={sampleLesson.path} className={styles.tap}>
            {about.sampleLink}
          </TextLink>
        </div>
      </Split>
    </Section>
  );
}
