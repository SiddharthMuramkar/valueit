import { shared } from "@/site/content/shared";
import { LabelTag } from "@/site/ui/Tag";

/**
 * The small, honest mark on words written ahead rather than said live: a
 * dashed "Recording" tag, with the full sentence beside it at the first
 * recording on the page.
 */
export function RecordingLabel({
  text = shared.recordingLabel,
  first,
}: {
  /** A shorter wording, from the page's own content file. */
  text?: string;
  /**
   * The first recording on the page, which prints the full sentence under
   * its constant id; false for a later one, which shows the tag alone. Left
   * out, words past their first sentence print as they are, under no id.
   */
  first?: boolean;
}) {
  return <LabelTag as="p" kind="recording" text={text} first={first} wide />;
}
