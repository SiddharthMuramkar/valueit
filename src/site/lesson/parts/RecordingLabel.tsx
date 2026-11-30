import { shared } from "@/site/content/shared";
import styles from "./RecordingLabel.module.css";

/** The small, honest mark on words written ahead rather than said live. */
export function RecordingLabel({
  text = shared.recordingLabel,
}: {
  /** A shorter wording, from the page's own content file. */
  text?: string;
}) {
  return <p className={styles.label}>{text}</p>;
}
