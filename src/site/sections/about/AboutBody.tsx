import { about } from "@/site/content/about";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./AboutBody.module.css";
import { Colophon } from "./Colophon";

const sampleLesson = route("sampleLesson");

/**
 * The body in the first person, then the independence paragraph, quiet, and
 * the way on: the sample Lesson first, asking for access second. The four
 * facts sit on the split line and stay in view beside the body.
 */
export function AboutBody() {
  return (
    <Section>
      <Split sticky="second" second={<Colophon className={styles.colophon} />}>
        <Prose>
          {about.body.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
          <p className={styles.independence}>{shared.independence}</p>
        </Prose>
        <div className={styles.links}>
          <ButtonLink href={sampleLesson.path}>{about.sampleLink}</ButtonLink>
          <ButtonLink href={accessButton.href} variant="secondary">
            {accessButton.label}
          </ButtonLink>
        </div>
      </Split>
    </Section>
  );
}
