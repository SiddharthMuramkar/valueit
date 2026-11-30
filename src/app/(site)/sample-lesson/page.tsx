import { sampleLesson } from "@/site/content/sample-lesson";
import { SamplePlayer } from "@/site/lesson/SamplePlayer";
import { pageMetadata } from "@/site/seo/metadata";
import { Heading } from "@/site/ui/Heading";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./page.module.css";

export const metadata = pageMetadata("sampleLesson");

export default function SampleLessonPage() {
  return (
    <Section space="tight" labelledBy="sample-lesson-title">
      <div className={styles.page}>
        <Split
          align="end"
          second={
            <p className={`${styles.webNote} ${styles.wideOnly}`}>
              {sampleLesson.webNote}
            </p>
          }
        >
          <Heading level={1} size="headline" id="sample-lesson-title">
            {sampleLesson.h1}
          </Heading>
          <p className={styles.lead}>{sampleLesson.lead}</p>
        </Split>
        <SamplePlayer />
        <p className={`${styles.webNote} ${styles.narrowOnly}`}>
          {sampleLesson.webNote}
        </p>
      </div>
    </Section>
  );
}
