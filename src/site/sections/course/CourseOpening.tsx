import { coursePage } from "@/site/content/course-page";
import { status } from "@/site/content/status";
import { Widget } from "@/site/kit/Widget";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { writtenDate } from "@/site/ui/written-date";
import styles from "./CourseOpening.module.css";
import { writtenLessonsByTopic } from "./written-lessons";

/** The h1, the lead, the dated status line, then the Course to scale. */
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
      <Widget
        id="course-scale"
        given={writtenLessonsByTopic()}
        headingLevel={2}
        showTitle={false}
        arrival="in-view"
        className={styles.scale}
      />
    </Section>
  );
}
