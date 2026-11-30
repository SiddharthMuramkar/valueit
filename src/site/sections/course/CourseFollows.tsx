import { coursePage } from "@/site/content/course-page";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { accessButton } from "@/site/content/status";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./CourseFollows.module.css";

/**
 * The foot: two paragraphs, what the Course follows and what a Lesson needs,
 * then the way on to a sample Lesson, the page's one primary button, and
 * "Ask for access" beside it as the secondary (docs/design-spec.md §6.1).
 */
export function CourseFollows() {
  return (
    <Section divided>
      <Split
        second={
          <div className={styles.second}>
            {/* No independence line here: the footer below carries it whole
                on every page, and the order sentence beside this says what
                the Course follows. */}
            <p className={styles.device}>{shared.needsLaptop}</p>
            <div className={styles.actions}>
              <ButtonLink href={route("sampleLesson").path}>
                {coursePage.sampleLink}
              </ButtonLink>
              <ButtonLink href={accessButton.href} variant="secondary">
                {accessButton.label}
              </ButtonLink>
            </div>
          </div>
        }
      >
        <Prose size="lead">
          <p>{coursePage.order}</p>
        </Prose>
      </Split>
    </Section>
  );
}
