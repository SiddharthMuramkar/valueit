import { home } from "@/site/content/home";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { sampleNoteId } from "@/site/ui/Tag";
import styles from "./Teacher.module.css";
import { TeacherLive } from "./TeacherLive";

export const teacherId = "one-teacher";

/**
 * §3. The h2 and one paragraph, then the Lesson screen's frame in small, from
 * gutter to gutter: the strip with the recording's tag and its full sentence,
 * the first on the page, and the Widget's Sample tag; the Chatbot's recorded
 * words on canvas; the sale-split Widget raised from the split line. One
 * teacher. The Sample tag stands alone here, so the section points at the
 * sentence the hero prints.
 */
export function Teacher() {
  return (
    <Section
      id={teacherId}
      labelledBy="teacher-title"
      describedBy={sampleNoteId}
    >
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
