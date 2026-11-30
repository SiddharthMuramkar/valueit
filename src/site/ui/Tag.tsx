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

/** The two labels for something not real yet, each with its full sentence and where it prints. */
const kinds = {
  sample: { sentence: shared.sampleLabel, id: sampleNoteId },
  recording: { sentence: shared.recordingLabel, id: recordingNoteId },
} as const;

type LabelKind = keyof typeof kinds;

/** A label's first sentence: "Sample." of "Sample. Set up ahead for this page. …". */
function firstSentence(text: string): string {
  const cut = text.indexOf(". ");
  return cut === -1 ? text : text.slice(0, cut + 1);
}

/** The kind whose full sentence starts as these words do: "Recording." is a recording. */
function kindOf(text: string): LabelKind | undefined {
  const lead = firstSentence(text);
  return (Object.keys(kinds) as LabelKind[]).find(
    (kind) => firstSentence(kinds[kind].sentence) === lead,
  );
}

type LabelProps = {
  /**
   * The label's words: the full sentence, "Sample. Set up ahead for this
   * page. …", or a page's shorter line, "Recording.". The first sentence,
   * without its full stop, is the tag.
   */
  text: string;
  /** A sample or a recording. Left out, the words say which. */
  kind?: LabelKind;
  /** Not real yet, as every sample and recording is. Otherwise solid. */
  dashed?: boolean;
  /**
   * The first label of its kind on the page: the kind's full sentence prints
   * beside the tag, under the kind's constant id, and the tag is left to the
   * eye. Set false on a later label: it shows the tag alone, and the page
   * points its container at the first sentence with aria-describedby. Left
   * out, words that run past their first sentence print as they are, under
   * no id, so a page not yet wired can never print one id twice.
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
  kind = kindOf(text),
  dashed = true,
  first,
  wide = false,
  as: Element = "span",
}: LabelProps) {
  const lead = firstSentence(text);
  const named = first && kind ? kinds[kind] : undefined;
  const sentence =
    named?.sentence ??
    (first || (first === undefined && lead !== text) ? text : undefined);
  return (
    <Element
      className={cn(
        styles.label,
        sentence && styles.withNote,
        wide && styles.wide,
      )}
    >
      <Tag dashed={dashed} aria-hidden={sentence !== undefined}>
        {lead.replace(/\.$/, "")}
      </Tag>
      {sentence && (
        <span id={named?.id} className={styles.note}>
          {sentence}
        </span>
      )}
    </Element>
  );
}
