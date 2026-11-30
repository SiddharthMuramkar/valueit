import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import styles from "./Teacher.module.css";
import { TeacherLive } from "./TeacherLive";

export const teacherId = "one-teacher";

/**
 * §3. The h2 and one paragraph, then a recording frame from gutter to
 * gutter: the Chatbot's recorded words on canvas, the sale-split Widget
 * raised from the split line, one teacher.
 */
export function Teacher() {
  return (
    <Section id={teacherId} labelledBy="teacher-title">
      <div className={styles.intro}>
        <Heading level={2} size="title" id="teacher-title">
          {home.teacher.h2}
        </Heading>
        <Prose>
          <p>{home.teacher.para}</p>
        </Prose>
      </div>
      <TeacherLive />
    </Section>
  );
}
