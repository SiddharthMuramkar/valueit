import { topics } from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { Tag } from "@/site/ui/Tag";
import styles from "./ProvisionalTopics.module.css";

const about: Readonly<Record<string, string>> = coursePage.topicAbout;

/** The four Topics after Accounting 101, as dashed plans, then the total. */
export function ProvisionalTopics() {
  const provisional = topics.filter((topic) => topic.provisional);
  return (
    <Section>
      <div className={styles.topics}>
        {provisional.map((topic) => (
          <section key={topic.key} aria-labelledby={topic.key}>
            <Split
              second={
                <p className={styles.plan}>
                  <span>{coursePage.provisional.note}</span>
                  <span className={styles.count}>
                    {coursePage.provisional.count.replace(
                      "{n}",
                      String(topic.lessonCount),
                    )}
                    <Tag dashed>{coursePage.provisional.tag}</Tag>
                  </span>
                </p>
              }
            >
              <Heading
                level={2}
                size="title"
                id={topic.key}
                className={styles.heading}
              >
                {topic.name}
              </Heading>
              {about[topic.key] ? (
                <Prose quiet className={styles.about}>
                  <p>{about[topic.key]}</p>
                </Prose>
              ) : null}
            </Split>
          </section>
        ))}
      </div>
      <div className={styles.totalRow}>
        <p className={styles.total}>{coursePage.total}</p>
      </div>
    </Section>
  );
}
