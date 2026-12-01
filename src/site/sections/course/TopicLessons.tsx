import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  courseMarks,
  isLessonOpen,
  type Topic,
  topics,
} from "@/site/content/course";
import { coursePage } from "@/site/content/course-page";
import { Widget } from "@/site/kit/Widget";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { type RuledRow, RuledRows } from "@/site/ui/RuledRows";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import styles from "./TopicLessons.module.css";
import { writtenLessons } from "./written-lessons";

const about: Readonly<Partial<Record<string, string>>> = coursePage.topicAbout;

function LessonState({ open, written }: { open: boolean; written: boolean }) {
  return (
    <span className={styles.state}>
      {open ? courseMarks.open : courseMarks.notOpenYet}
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

function lessonRows(
  topic: Topic,
  written: readonly number[],
  underFirst: ReactNode,
): RuledRow[] {
  return topic.lessons.map((title, index) => {
    const number = index + 1;
    return {
      key: String(number),
      number,
      label: title,
      below: number === 1 ? underFirst : undefined,
      value: (
        <LessonState
          open={isLessonOpen(topic.key, number)}
          written={written.includes(number)}
        />
      ),
    };
  });
}

/**
 * One Topic with its Lesson titles set: its name held in the left column,
 * its Lessons ruled on the split line. `more` follows its about, and
 * `underFirst` sits under Lesson 1's title.
 */
export function TopicLessons({
  topic,
  more,
  underFirst,
}: {
  topic: Topic;
  more?: string;
  underFirst?: ReactNode;
}) {
  const headingId = `topic-${topic.key}`;
  const rows = lessonRows(topic, writtenLessons(topic.key), underFirst);
  return (
    <Section labelledBy={headingId}>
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
            labelledBy={headingId}
            rows={rows}
            className={cn(
              styles.lessons,
              underFirst !== undefined && styles.underFirst,
            )}
          />
        }
      >
        <div className={styles.name}>
          <Heading level={2} size="title" id={headingId}>
            {topic.name}
          </Heading>
          <Prose quiet>
            {about[topic.key] ? <p>{about[topic.key]}</p> : null}
            {more ? <p>{more}</p> : null}
          </Prose>
        </div>
      </Split>
    </Section>
  );
}

/**
 * Every Topic with its Lesson titles set, in the Course's order. Accounting
 * 101 keeps what is its own: the line on its teaching example, and Lesson 1's
 * minutes under its title.
 */
export function TopicsWithLessons() {
  return topics
    .filter((topic) => topic.lessons.length > 0)
    .map((topic) =>
      topic.key === "accounting-101" ? (
        <TopicLessons
          key={topic.key}
          topic={topic}
          more={coursePage.accounting101.example}
          underFirst={<LessonMinutes />}
        />
      ) : (
        <TopicLessons key={topic.key} topic={topic} />
      ),
    );
}
