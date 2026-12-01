import { topics } from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./ProvisionalTopics.module.css";

const about: Readonly<Record<string, string>> = coursePage.topicAbout;

/** The Topics whose Lesson titles are not set yet, as dashed plans, then the total. */
export function ProvisionalTopics() {
  const provisional = topics.filter((topic) => topic.provisional);
  return (
    <Section>
      <div className={styles.topics}>
        {provisional.map((topic) => {
          const headingId = `topic-${topic.key}`;
          return (
            <section
              key={topic.key}
              aria-labelledby={headingId}
              className={styles.topic}
            >
              <Split
                second={
                  <p className={styles.plan}>
                    <span className={styles.note}>
                      {coursePage.provisional.note}
                    </span>
                    <span className={styles.count}>
                      {coursePage.provisional.count.replace(
                        "{n}",
                        String(topic.lessonCount),
                      )}
                    </span>
                  </p>
                }
              >
                <Heading level={2} size="title" id={headingId}>
                  {topic.name}
                </Heading>
                {about[topic.key] ? (
                  <p className={styles.about}>{about[topic.key]}</p>
                ) : null}
              </Split>
            </section>
          );
        })}
      </div>
      <div className={styles.totalRow}>
        <p className={styles.total}>{coursePage.total}</p>
      </div>
    </Section>
  );
}
