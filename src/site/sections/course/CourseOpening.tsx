import { coursePage } from "@/site/content/course-page";
import { status } from "@/site/content/status";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { writtenDate } from "@/site/ui/written-date";
import styles from "./CourseOpening.module.css";

/** The opening: the h1, the lead and the dated status line. */
export function CourseOpening() {
  return (
    <Section space="tight" labelledBy="course-title">
      <div className={styles.head}>
        <Heading level={1} size="headline" id="course-title">
          {coursePage.h1}
        </Heading>
        <Prose size="lead" quiet>
          <p>{coursePage.lead}</p>
        </Prose>
        <p className={styles.status}>
          <time dateTime={status.asOf} className={styles.date}>
            {writtenDate(status.asOf)}
          </time>
          . {status.line} {coursePage.statusAfter}
        </p>
      </div>
    </Section>
  );
}
