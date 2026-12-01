import { cn } from "@/lib/utils";
import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./Problem.module.css";
import { teacherId } from "./Teacher";
import { wrongId } from "./WrongPick";

/**
 * Where a jump to the hero lands: its h1, which flashes as any heading a
 * jump names does. The hero's section has no h2 of its own to flash.
 */
const heroHeadingId = "hero-title";

/**
 * §2. The owner's four claims as ruled rows: each sentence in the serif at
 * the statement size, its answer on the split line. The first answer leaves
 * the site, with the independence note under it; each of the other three
 * rows is one link, the whole row, to the section that answers it.
 */
export function Problem() {
  const [first, ...rest] = home.problem.sentences;
  const answers = [`#${wrongId}`, `#${teacherId}`, `#${heroHeadingId}`];
  return (
    <Section id="problem" labelledBy="problem-title">
      <Heading level={2} size="title" id="problem-title" className={styles.h2}>
        {home.problem.h2}
      </Heading>
      <ul className={styles.claims}>
        <li className={styles.claim}>
          <div className={styles.row}>
            <p className={styles.sentence}>{first}</p>
            <div className={styles.answer}>
              <p>
                <TextLink href={home.problem.classHref}>
                  {home.problem.classLink}
                </TextLink>
              </p>
              <p className={styles.note}>{home.problem.independenceNote}</p>
            </div>
          </div>
        </li>
        {rest.map((sentence, index) => (
          <li key={sentence} className={styles.claim}>
            <a href={answers[index]} className={cn(styles.row, styles.link)}>
              <span className={styles.sentence}>{sentence}</span>{" "}
              <span className={styles.answer}>
                <span className={styles.to}>{home.problem.xrefs[index]}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
