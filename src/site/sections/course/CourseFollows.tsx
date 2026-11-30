import { coursePage } from "@/site/content/course-page";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { ArrowRightIcon } from "@/site/ui/icons";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./CourseFollows.module.css";

/** What the Course follows and the way on to a sample Lesson. */
export function CourseFollows() {
  return (
    <Section divided>
      <Split
        second={
          <div className={styles.second}>
            {/* No independence line here: the footer below carries it whole
                on every page, and the order sentence beside this says what
                the Course follows. */}
            <ButtonLink
              href={route("sampleLesson").path}
              variant="outline"
              icon={<ArrowRightIcon />}
            >
              {coursePage.sampleLink}
            </ButtonLink>
            <p className={styles.device}>{shared.needsLaptop}</p>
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
