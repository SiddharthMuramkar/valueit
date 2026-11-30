import { Icon } from "./icons";
import styles from "./KeepList.module.css";
import { lessonWords } from "./words";

export type HeadingLevel = 2 | 3 | 4;

/** "What to keep": the short list that ends a Lesson, each line ticked. */
export function KeepList({
  items,
  heading = lessonWords.whatToKeep,
  level = 3,
}: {
  items: readonly string[];
  heading?: string;
  /** The heading's level in the page around it. */
  level?: HeadingLevel;
}) {
  const Heading = `h${level}` as const;
  return (
    <section className={styles.keep}>
      <Heading className={styles.heading}>{heading}</Heading>
      {/* role="list" keeps the list a list in Safari once its bullets go. */}
      {/* biome-ignore lint/a11y/noRedundantRoles: Safari drops it otherwise */}
      <ul className={styles.list} role="list">
        {items.map((item) => (
          <li key={item} className={styles.item}>
            <span className={styles.mark}>
              <Icon name="tick" className={styles.tick} />
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
