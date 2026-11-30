import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import { heroId } from "./Hero";
import styles from "./Problem.module.css";
import { teacherId } from "./Teacher";
import { wrongId } from "./WrongPick";

/**
 * §2. The owner's four sentences, large, with no Widget. On the split line,
 * on each sentence's first baseline: the Class and the independence note,
 * then a link to the section that answers each of the other three.
 */
export function Problem() {
  const [first, ...rest] = home.problem.sentences;
  const answers = [`#${wrongId}`, `#${teacherId}`, `#${heroId}`];
  return (
    <Section id="problem" labelledBy="problem-title">
      <Heading
        level={2}
        size="headline"
        id="problem-title"
        className={styles.h2}
      >
        {home.problem.h2}
      </Heading>
      <div className={styles.rows}>
        <div className={styles.row}>
          <p className={styles.sentence} data-first="">
            {first}
          </p>
          <div className={styles.note}>
            <p>
              <TextLink href={home.problem.classHref}>
                {home.problem.classLink}
              </TextLink>
            </p>
            <p>{home.problem.independenceNote}</p>
          </div>
        </div>
        {rest.map((sentence, index) => (
          <div key={sentence} className={styles.row}>
            <p className={styles.sentence}>{sentence}</p>
            <p className={styles.note}>
              <TextLink href={answers[index]}>
                {home.problem.xrefs[index]}
              </TextLink>
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}
