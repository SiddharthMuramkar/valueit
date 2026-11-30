import {
  accounting101Lessons,
  courseMarks,
  isLessonOpen,
  topics,
} from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { Widget } from "@/site/kit/Widget";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { type RuledRow, RuledRows } from "@/site/ui/RuledRows";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./Accounting101.module.css";
import { writtenLessons } from "./written-lessons";

const accounting101 = topics[0];

function LessonState({
  number,
  written,
}: {
  number: number;
  written: boolean;
}) {
  return (
    <span className={styles.state}>
      {isLessonOpen(number) ? courseMarks.open : courseMarks.notOpenYet}
      {written ? (
        <span className={styles.written}> {coursePage.state.planWritten}</span>
      ) : null}
    </span>
  );
}

/** Lesson 1's ideas as one bar of about 25 minutes, under its title. */
function LessonMinutes() {
  return (
    <div className={styles.minutes}>
      <Widget
        id="lesson-minutes"
        headingLevel={3}
        showTitle={false}
        lay="flat"
      />
      <p className={styles.caption}>{coursePage.minutesCaption}</p>
    </div>
  );
}

function lessonRows(written: readonly number[]): RuledRow[] {
  return accounting101Lessons.map(({ number, title }) => ({
    key: String(number),
    number,
    label: title,
    below: number === 1 ? <LessonMinutes /> : undefined,
    value: <LessonState number={number} written={written.includes(number)} />,
  }));
}

/** Accounting 101: its name held in the left column, its twelve Lessons ruled on the split line. */
export function Accounting101() {
  const rows = lessonRows(writtenLessons(accounting101.key));
  return (
    <Section labelledBy="topic-accounting-101">
      <Split
        className={styles.split}
        second={
          <RuledRows
            as="ol"
            size="body"
            height="tall"
            valueTone="quiet"
            ruleAbove
            ruleBelow
            labelledBy="topic-accounting-101"
            rows={rows}
            className={styles.lessons}
          />
        }
      >
        <div className={styles.name}>
          <Heading level={2} size="title" id="topic-accounting-101">
            {accounting101.name}
          </Heading>
          <Prose quiet>
            <p>{coursePage.accounting101.about}</p>
            <p>{coursePage.accounting101.example}</p>
          </Prose>
        </div>
      </Split>
    </Section>
  );
}
