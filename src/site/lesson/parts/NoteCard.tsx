import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./NoteCard.module.css";

/**
 * One saved Note (docs/design-spec.md §8.7): the Lesson and the day it was
 * saved in the micro size, what was kept in the serif, anything else it holds
 * (its Widget), and the Student's own line in Inter under a hairline.
 *
 * In the list of Notes the whole card is one link to its Note. On the Note's
 * own page it is a region named by what it holds.
 */
export function NoteCard({
  head,
  sentences,
  children,
  own,
  href,
  label,
}: {
  /** The Lesson, and the day the Note was saved. */
  head: ReactNode;
  /** What was kept, said in the serif: a Chatbot answer, the lines to keep. */
  sentences?: ReactNode;
  /** Anything else the Note holds, such as its Widget, after the sentences. */
  children?: ReactNode;
  /** The Student's own line, or the field that keeps it. */
  own?: ReactNode;
  /** The Note's own page, where the whole card leads. */
  href?: string;
  /** What the Note holds, which names the card on the Note's own page. */
  label?: string;
}) {
  const parts = (
    <>
      <p className={styles.head}>{head}</p>
      {sentences !== undefined && (
        <div className={styles.sentences}>{sentences}</div>
      )}
      {children}
      {own !== undefined && <div className={styles.own}>{own}</div>}
    </>
  );
  if (href !== undefined) {
    return (
      <Link href={href} className={cn(styles.note, styles.link)}>
        {parts}
      </Link>
    );
  }
  if (label !== undefined) {
    return (
      <section aria-label={label} className={styles.note}>
        {parts}
      </section>
    );
  }
  return <article className={styles.note}>{parts}</article>;
}
