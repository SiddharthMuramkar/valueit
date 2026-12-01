import { cn } from "@/lib/utils";
import { sampleLesson } from "@/site/content/sample-lesson";
import { SamplePlayer } from "@/site/lesson/SamplePlayer";
import { pageMetadata } from "@/site/seo/metadata";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./page.module.css";

export const metadata = pageMetadata("sampleLesson");

/**
 * One short band (the h1 and the sentence under it, the note about web
 * search on the split line), so the Lesson screen starts high; then the
 * screen, with its controls in its strip; then the part on screen.
 */
export default function SampleLessonPage() {
  return (
    <Section space="tight" labelledBy="sample-lesson-title">
      <div className={styles.page}>
        <Split
          align="end"
          className={styles.band}
          second={
            <p className={cn(styles.webNote, styles.onSplitLine)}>
              {sampleLesson.webNote}
            </p>
          }
        >
          <Heading level={1} size="headline" id="sample-lesson-title">
            {sampleLesson.h1}
          </Heading>
          <Prose size="lead" quiet className={styles.lead}>
            <p>{sampleLesson.lead}</p>
          </Prose>
        </Split>
        <SamplePlayer />
        <p className={cn(styles.webNote, styles.afterLesson)}>
          {sampleLesson.webNote}
        </p>
      </div>
    </Section>
  );
}
