import styles from "./SampleLabel.module.css";

/**
 * A sample or recording label: its first word ("Sample.", "Recording.") at
 * 640 in ink, the rest in quiet ink, wrapping within a narrow measure so it
 * can sit on a title's baseline.
 */
export function SampleLabel({
  text,
  dashed = true,
  wide = false,
}: {
  text: string;
  /** On one line where there is room, as in a recording strip. */
  wide?: boolean;
  /** The dashed mark before it: dashed means not real yet. */
  dashed?: boolean;
}) {
  const cut = text.indexOf(". ");
  const first = cut === -1 ? text : text.slice(0, cut + 1);
  const rest = cut === -1 ? "" : text.slice(cut + 1);
  return (
    <span className={wide ? `${styles.label} ${styles.wide}` : styles.label}>
      {dashed ? <span className={styles.mark} aria-hidden="true" /> : null}
      <span>
        <strong className={styles.first}>{first}</strong>
        {rest}
      </span>
    </span>
  );
}
