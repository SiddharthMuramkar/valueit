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
import { Tag } from "@/site/ui/Tag";
import styles from "./Accounting101.module.css";
import { writtenLessons } from "./written-lessons";

const accounting101 = topics[0];

/**
 * A Lesson's state as tags: dashed while it is not open yet (not real yet),
 * solid once it is open; and a solid tag once its Lesson Plan is written.
 */
function LessonState({
  number,
  written,
}: {
  number: number;
  written: boolean;
}) {
  const open = isLessonOpen(number);
  return (
    <span className={styles.state}>
      <Tag dashed={!open}>
        {open ? courseMarks.open : courseMarks.notOpenYet}
      </Tag>
      {written ? <Tag>{coursePage.state.planWritten}</Tag> : null}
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
    <Section labelledBy={accounting101.key}>
      <Split
        sticky="text"
        second={
          <RuledRows
            as="ol"
            size="body"
            height="tall"
            valueTone="quiet"
            ruleAbove
            ruleBelow
            labelledBy={accounting101.key}
            rows={rows}
            className={styles.lessons}
          />
        }
      >
        <div className={styles.name}>
          <Heading
            level={2}
            size="title"
            id={accounting101.key}
            className={styles.heading}
          >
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
