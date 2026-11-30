import { access } from "@/site/content/access";
import { route } from "@/site/content/routes";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./AccessQuestions.module.css";

/**
 * Six questions and answers, every answer open. Set in the second column
 * under the steps, beside the h1 and lead, which travel with them.
 */
export function AccessQuestions() {
  return (
    <div className={styles.questions}>
      <dl className={styles.list}>
        {access.questions.map((item) => (
          <div key={item.key} className={styles.item}>
            <dt id={item.key} className={styles.question}>
              {item.question}
            </dt>
            <dd className={styles.answer}>{item.answer}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.links}>
        <TextLink href={route("privacy").path} className={styles.tap}>
          {access.privacyLink}
        </TextLink>
        <TextLink href={route("sampleLesson").path} className={styles.tap}>
          {access.sampleLink}
        </TextLink>
      </p>
    </div>
  );
}
