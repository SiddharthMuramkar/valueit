import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { shared } from "@/site/content/shared";
import styles from "./Tag.module.css";

type Props = {
  children: ReactNode;
  /**
   * Not real yet: "Sample", "Recording", "provisional", "Not open yet". A
   * dashed edge and quiet words, as dashed means everywhere on the site.
   * Without it the tag is solid, for something true now: "Built for you",
   * "Lesson Plan written".
   */
  dashed?: boolean;
  /** An icon drawn before the words, such as <TickIcon />. */
  icon?: ReactNode;
  /** Left to the eye, where the words beside it already say it. */
  "aria-hidden"?: boolean;
  className?: string;
};

/** The one part that draws every small label beside a thing. */
export function Tag({
  children,
  dashed = false,
  icon,
  "aria-hidden": hidden,
  className,
}: Props) {
  return (
    <span
      className={cn(
        styles.tag,
        dashed ? styles.dashed : styles.solid,
        className,
      )}
      aria-hidden={hidden || undefined}
    >
      {icon}
      {children}
    </span>
  );
}

/**
 * Where the full Sample sentence prints, at the first sample label on a page.
 * Every later sample's container points at it with aria-describedby.
 */
export const sampleNoteId = "sample-note";

/** Where the full Recording sentence prints, at the first recording label on a page. */
export const recordingNoteId = "recording-note";

/** A label's first sentence: "Sample." of "Sample. Set up ahead for this page. …". */
function firstSentence(text: string): string {
  const cut = text.indexOf(". ");
  return cut === -1 ? text : text.slice(0, cut + 1);
}

const noteIds = new Map([
  [firstSentence(shared.sampleLabel), sampleNoteId],
  [firstSentence(shared.recordingLabel), recordingNoteId],
]);

type LabelProps = {
  /**
   * The label's words: the full sentence, "Sample. Set up ahead for this
   * page. …", or a page's shorter line, "Recording.". The first sentence,
   * without its full stop, is the tag.
   */
  text: string;
  /** Not real yet, as every sample and recording is. Otherwise solid. */
  dashed?: boolean;
  /**
   * The first label of its kind on the page: the full sentence prints beside
   * the tag, under the kind's constant id, and the tag is left to the eye. A
   * later label shows the tag alone, and the page points its container at
   * the sentence with aria-describedby. Left out, the sentence prints when
   * the words run past their first sentence.
   */
  first?: boolean;
  /** The sentence on one line where there is room, as in a recording strip. */
  wide?: boolean;
  /** A paragraph of its own, or a run inside one. */
  as?: "span" | "p";
};

/** A sample's or a recording's label: its tag, and once a page its full sentence. */
export function LabelTag({
  text,
  dashed = true,
  first,
  wide = false,
  as: Element = "span",
}: LabelProps) {
  const lead = firstSentence(text);
  const full = first ?? lead !== text;
  return (
    <Element
      className={cn(styles.label, full && styles.withNote, wide && styles.wide)}
    >
      <Tag dashed={dashed} aria-hidden={full}>
        {lead.replace(/\.$/, "")}
      </Tag>
      {full && (
        <span id={noteIds.get(lead)} className={styles.note}>
          {text}
        </span>
      )}
    </Element>
  );
}
