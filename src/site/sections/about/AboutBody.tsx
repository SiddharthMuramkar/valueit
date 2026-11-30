import { about } from "@/site/content/about";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./AboutBody.module.css";
import { Colophon } from "./Colophon";

const sampleLesson = route("sampleLesson");

/** The body in the first person; the colophon from the split line. */
export function AboutBody() {
  return (
    <Section>
      <Split align="stretch" second={<Colophon className={styles.colophon} />}>
        <Prose>
          {about.body.map((paragraph) => (
            <p key={paragraph.slice(0, 24)}>{paragraph}</p>
          ))}
          <p className={styles.independence}>{shared.independence}</p>
        </Prose>
        <div className={styles.links}>
          <ButtonLink href={accessButton.href} variant="outline">
            {accessButton.label}
          </ButtonLink>
          <TextLink href={sampleLesson.path}>{about.sampleLink}</TextLink>
        </div>
      </Split>
    </Section>
  );
}
