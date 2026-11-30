import { coursePage } from "@/site/content/course-page";
import { home } from "@/site/content/home";
import { route } from "@/site/content/routes";
import { shared } from "@/site/content/shared";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { ArrowRightIcon } from "@/site/ui/icons";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./CourseFollows.module.css";

/** What the Course follows, who it is not, and the way on to a sample Lesson. */
export function CourseFollows() {
  return (
    <Section divided>
      <Split
        second={
          <div className={styles.second}>
            {/* The short note, not the full paragraph: the order sentence
                beside it already says what the Course follows, and the
                footer below carries the paragraph whole. */}
            <Prose quiet>
              <p>{home.problem.independenceNote}</p>
            </Prose>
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
