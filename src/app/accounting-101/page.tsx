import { requireApproved } from "@/access/access";
import { StudentFrame } from "@/components/student-frame";
import { accounting101 } from "@/course/accounting-101";
import { lessonProgress } from "@/lesson-attempts/lesson-attempts";
import { coursePage } from "@/site/content/course-page";
import { ButtonLink } from "@/site/ui/ButtonLink";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { type RuledRow, RuledRows } from "@/site/ui/RuledRows";
import { Section } from "@/site/ui/Section";
import { Split } from "@/site/ui/Split";
import { Tag } from "@/site/ui/Tag";
import { TextLink } from "@/site/ui/TextLink";
import styles from "./page.module.css";

type Progress = Awaited<ReturnType<typeof lessonProgress>>;

/**
 * A Lesson's title: the page's one primary button for the next Lesson to
 * take, a link for one already finished, and words alone for a closed one.
 */
function LessonTitle({
  name,
  href,
  isNext,
  isClosed,
}: {
  name: string;
  href: string;
  isNext: boolean;
  isClosed: boolean;
}) {
  if (isNext) {
    return (
      <ButtonLink href={href} className={styles.next}>
        {name}
      </ButtonLink>
    );
  }
  if (isClosed) {
    return <span className={styles.closed}>{name}</span>;
  }
  return <TextLink href={href}>{name}</TextLink>;
}

/**
 * The twelve Lessons as the Course page lists them (docs/design-spec.md
 * §9.4): number, title and state. Each state is a tag: dashed while the
 * Lesson is closed, solid once it is open to this Student.
 */
function lessonRows(progress: Progress): RuledRow[] {
  const next = progress.findIndex(({ state }) => state === "Next");
  return accounting101.lessons.map((name, index) => {
    const number = index + 1;
    const { state, ready } = progress[index];
    return {
      key: String(number),
      number,
      label: (
        <span className={styles.title}>
          <LessonTitle
            name={name}
            href={`/${accounting101.slug}/${number}`}
            isNext={index === next}
            isClosed={state === "Closed"}
          />
          {ready ? null : (
            <span className={styles.notReady}>
              This Lesson is not ready yet.
            </span>
          )}
        </span>
      ),
      value: <Tag dashed={state === "Closed"}>{state}</Tag>,
    };
  });
}

/** The Topic page: Accounting 101, held in the left column, and its Lessons on the split line. */
export default async function TopicPage() {
  const person = await requireApproved();

  const progress = await lessonProgress(person);

  return (
    <StudentFrame person={person}>
      <Section space="tight" labelledBy="topic-title">
        <Split
          sticky="text"
          second={
            <RuledRows
              as="ol"
              label="Lessons"
              size="body"
              height="tall"
              valueTone="quiet"
              ruleAbove
              ruleBelow
              rows={lessonRows(progress)}
              className={styles.lessons}
            />
          }
        >
          <div className={styles.name}>
            <Heading level={1} size="headline" id="topic-title">
              {accounting101.name}
            </Heading>
            <Prose quiet>
              <p>{coursePage.accounting101.about}</p>
              <p>{coursePage.accounting101.example}</p>
            </Prose>
          </div>
        </Split>
      </Section>
    </StudentFrame>
  );
}
