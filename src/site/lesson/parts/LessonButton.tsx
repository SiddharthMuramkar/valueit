"use client";

import { Icon, type IconName } from "./icons";
import styles from "./LessonButton.module.css";
import { ThinkingBars } from "./ThinkingBars";
import { lessonWords } from "./words";

export type LessonButtonKind =
  | "goOn"
  | "send"
  | "tryAgain"
  | "askAgain"
  | "stuck"
  | "saveNote"
  | "notes"
  | "pause"
  | "play";

/** The three strengths of one look: ink, outline, or a quiet wash. */
type Look = "primary" | "secondary" | "quiet";
/** Regular is 44px tall; compact is 36px to see and 44px to press. */
type Size = "regular" | "compact";

/** How each of the Lesson's own buttons looks and what it is called. */
const kinds = {
  goOn: {
    look: "primary",
    size: "regular",
    label: lessonWords.goOn,
    icon: "go",
  },
  send: {
    look: "primary",
    size: "regular",
    label: lessonWords.send,
    icon: null,
  },
  tryAgain: {
    look: "secondary",
    size: "regular",
    label: lessonWords.tryAgain,
    icon: null,
  },
  askAgain: {
    look: "secondary",
    size: "regular",
    label: lessonWords.askAgain,
    icon: null,
  },
  stuck: {
    look: "quiet",
    size: "regular",
    label: lessonWords.stuck,
    icon: null,
  },
  saveNote: {
    look: "quiet",
    size: "regular",
    label: lessonWords.saveNote,
    icon: "note",
  },
  notes: {
    look: "quiet",
    size: "compact",
    label: lessonWords.notes,
    icon: "note",
  },
  pause: {
    look: "quiet",
    size: "compact",
    label: lessonWords.pause,
    icon: "pause",
  },
  play: {
    look: "quiet",
    size: "compact",
    label: lessonWords.play,
    icon: "play",
  },
} as const satisfies Record<
  LessonButtonKind,
  { look: Look; size: Size; label: string; icon: IconName | null }
>;

/**
 * One of the Lesson's own buttons. "Go on" and "Send" are primary, the one
 * step forward; the buttons that answer a failure are secondary; "I'm stuck"
 * is always findable and never louder than Send. An unavailable button stays
 * in the tab order and can point to the sentence that says why; a busy one
 * keeps its words and shows the thinking mark before them. "Save as Note",
 * once saved, reads "Saved to Notes" and is unavailable: its words carry the
 * state.
 */
export function LessonButton({
  kind,
  saved,
  expanded,
  unavailable,
  busy,
  describedBy,
  detail,
  count,
  type = "button",
  onClick,
}: {
  kind: LessonButtonKind;
  /** Save as Note only: it has been saved. */
  saved?: boolean;
  /** For a button that shows or hides something, such as a hint. */
  expanded?: boolean;
  /** Nothing to do yet, such as Send while the box is empty. */
  unavailable?: boolean;
  /** Working, such as Send while the reply is written. */
  busy?: boolean;
  /** The id of the sentence that says why the button is unavailable. */
  describedBy?: string;
  /** Words after the label, such as the next idea after "Go on". */
  detail?: string;
  /** Notes: how many are saved. */
  count?: number;
  /** "submit" to send the form it sits in. */
  type?: "button" | "submit";
  onClick?: () => void;
}) {
  const spec = kinds[kind];
  const isSaved = kind === "saveNote" && saved === true;
  const label = isSaved ? lessonWords.savedNote : spec.label;
  const icon: IconName | null = isSaved ? "tick" : spec.icon;
  // An arrow follows the words, since it moves the Lesson forward; any other
  // icon leads them.
  const iconAfter = icon === "go";
  // Busy and saved take the unavailable look and do nothing when pressed.
  const isUnavailable = unavailable === true || busy === true || isSaved;
  return (
    <button
      type={type}
      className={styles.button}
      data-look={spec.look}
      data-size={spec.size}
      data-saved={isSaved || undefined}
      aria-disabled={isUnavailable || undefined}
      aria-expanded={expanded}
      aria-describedby={describedBy}
      onClick={(event) => {
        // Still focusable, so still pressable: a press does nothing.
        if (isUnavailable) {
          event.preventDefault();
          return;
        }
        onClick?.();
      }}
    >
      {busy ? <ThinkingBars moving /> : null}
      {icon && !iconAfter ? <Icon name={icon} className={styles.icon} /> : null}
      <span className={styles.label}>
        {detail ? `${label}: ${detail}` : label}
      </span>
      {count === undefined ? null : (
        <span className={styles.count}>{count}</span>
      )}
      {icon && iconAfter ? <Icon name={icon} className={styles.icon} /> : null}
    </button>
  );
}
