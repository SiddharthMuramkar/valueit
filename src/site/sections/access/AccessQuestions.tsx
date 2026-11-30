import { access } from "@/site/content/access";
import { route } from "@/site/content/routes";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./AccessQuestions.module.css";

/** Six questions and answers, every answer open, from the split line. */
export function AccessQuestions() {
  return (
    <Section>
      <div className={styles.row}>
        <div className={styles.second}>
          <dl className={styles.list}>
            {access.questions.map((item) => (
              <div key={item.key} className={styles.item}>
                <dt className={styles.question}>{item.question}</dt>
                <dd className={styles.answer}>{item.answer}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.links}>
            <TextLink href={route("privacy").path}>
              {access.privacyLink}
            </TextLink>
            <TextLink href={route("sampleLesson").path}>
              {access.sampleLink}
            </TextLink>
          </p>
        </div>
      </div>
    </Section>
  );
}
