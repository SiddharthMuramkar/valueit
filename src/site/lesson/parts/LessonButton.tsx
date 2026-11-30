import { Icon, type IconName } from "./icons";
import styles from "./LessonButton.module.css";
import { lessonWords } from "./words";

export type LessonButtonKind = "stuck" | "goOn" | "saveNote" | "send" | "notes";

/** How each of the Lesson's own buttons looks and what it is called. */
const kinds = {
  stuck: { look: "quiet", label: lessonWords.stuck, icon: null },
  goOn: { look: "primary", label: lessonWords.goOn, icon: "go" },
  saveNote: { look: "quiet", label: lessonWords.saveNote, icon: "note" },
  send: { look: "tonal", label: lessonWords.send, icon: "go" },
  notes: { look: "quiet", label: lessonWords.notes, icon: "note" },
} as const satisfies Record<
  LessonButtonKind,
  { look: string; label: string; icon: IconName | null }
>;

/**
 * One of the Lesson's own buttons. "Go on" is the one primary button and the
 * only blue fill; "I'm stuck" is always findable and never louder than Send.
 * "Save as Note" pressed reads "Saved to Notes": its words carry the state.
 */
export function LessonButton({
  kind,
  pressed,
  expanded,
  disabled,
  detail,
  count,
  onClick,
}: {
  kind: LessonButtonKind;
  /** Save as Note: saved. Any other kind: shown as pressed. */
  pressed?: boolean;
  /** For a button that shows or hides something, such as a hint. */
  expanded?: boolean;
  disabled?: boolean;
  /** Words after the label, such as the next idea after "Go on". */
  detail?: string;
  /** Notes: how many are saved. */
  count?: number;
  onClick?: () => void;
}) {
  const spec = kinds[kind];
  const saved = kind === "saveNote" && pressed === true;
  const label = saved ? lessonWords.savedNote : spec.label;
  const icon: IconName | null = saved ? "tick" : spec.icon;
  const iconFirst = kind === "saveNote" || kind === "notes";
  return (
    <button
      type="button"
      className={styles.button}
      data-look={spec.look}
      data-saved={saved || undefined}
      data-pressed={(kind !== "saveNote" && pressed) || undefined}
      aria-pressed={kind === "saveNote" ? undefined : pressed}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && iconFirst ? <Icon name={icon} className={styles.icon} /> : null}
      <span className={styles.label}>
        {detail ? `${label}: ${detail}` : label}
      </span>
      {count === undefined ? null : (
        <span className={styles.count}>{count}</span>
      )}
      {icon && !iconFirst ? <Icon name={icon} className={styles.icon} /> : null}
    </button>
  );
}
