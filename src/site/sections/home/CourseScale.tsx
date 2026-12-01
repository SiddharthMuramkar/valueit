import { home } from "@/site/content/home";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { Widget } from "@/site/kit/Widget";
import { writtenLessonsByTopic } from "@/site/sections/course/written-lessons";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./CourseScale.module.css";

/**
 * §6. The Course to scale: one block a Lesson, Accounting 101 first, the
 * provisional Topics as plans, each written Lesson Plan's block marked.
 * Nothing is open; nothing moves but the landing when it first comes into
 * view.
 */
export function CourseScale() {
  return (
    <Section id="the-course" labelledBy="course-title">
      <div className={styles.intro}>
        <Heading level={2} size="title" id="course-title">
          {home.course.h2}
        </Heading>
        <Prose>
          <p>
            {shared.tagline} {home.course.sentence}
          </p>
          <p className={styles.more}>
            <TextLink href={route("course").path}>{home.course.link}</TextLink>
          </p>
        </Prose>
      </div>
      <Widget
        id="course-scale"
        given={writtenLessonsByTopic()}
        arrival="in-view"
        headingLevel={3}
        showTitle={false}
        className={styles.figure}
      />
    </Section>
  );
}
