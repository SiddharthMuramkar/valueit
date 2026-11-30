import { LabelTag } from "@/site/ui/Tag";

/**
 * A sample or recording label, drawn by the tag: its first word ("Sample",
 * "Recording") as a dashed tag, and the full sentence beside it at the first
 * label of its kind on the page, wrapping within a narrow measure so it can
 * sit on a title's baseline.
 */
export function SampleLabel({
  text,
  dashed = true,
  wide = false,
  first,
}: {
  text: string;
  /** On one line where there is room, as in a recording strip. */
  wide?: boolean;
  /** Dashed means not real yet; without it the tag is solid. */
  dashed?: boolean;
  /**
   * The first label of its kind on the page, which prints the full sentence
   * under its constant id; false for a later one, which shows the tag alone.
   * Left out, words past their first sentence print as they are, under no id.
   */
  first?: boolean;
}) {
  return <LabelTag text={text} dashed={dashed} wide={wide} first={first} />;
}
