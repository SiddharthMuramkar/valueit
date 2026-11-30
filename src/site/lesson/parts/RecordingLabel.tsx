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
   * its constant id. Left out, a text past its first sentence prints.
   */
  first?: boolean;
}) {
  return <LabelTag as="p" text={text} first={first} wide />;
}
