import { Icon } from "./icons";
import type { HeadingLevel } from "./KeepList";
import styles from "./NoteCard.module.css";
import { lessonWords } from "./words";

/**
 * One saved Note as it shows in Notes: its title, what was saved (a sentence,
 * a named Widget, or both), where it came from, and the Student's own line.
 */
export function NoteCard({
  title,
  text,
  widget,
  from,
  own,
  level = 3,
}: {
  title: string;
  /** The saved sentence. */
  text?: string;
  /** The name of the saved Widget. */
  widget?: string;
  /** Where it came from, such as the Lesson and the idea; shown after "From". */
  from: string;
  /** A line of the Student's own, saved with the Note. */
  own?: string;
  level?: HeadingLevel;
}) {
  const Heading = `h${level}` as const;
  return (
    <article className={styles.note}>
      <Heading className={styles.title}>{title}</Heading>
      {text ? <p className={styles.text}>{text}</p> : null}
      {widget ? (
        <p className={styles.widget}>
          <span className={styles.widgetTag}>{lessonWords.widget}</span>
          <span>{widget}</span>
        </p>
      ) : null}
      {own ? (
        <p className={styles.own}>
          <span className={styles.ownLabel}>{lessonWords.ownLine}</span>
          <span>{own}</span>
        </p>
      ) : null}
      <p className={styles.from}>
        <Icon name="note" className={styles.fromIcon} />
        <span>
          {lessonWords.from} {from}
        </span>
      </p>
    </article>
  );
}
