import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { recordingNoteId, sampleNoteId } from "@/site/ui/Tag";
import { SampleLabel } from "./SampleLabel";

/**
 * A later recording's tags on Home, its stage being a recording with a
 * sample Widget on it: "Recording" and "Sample", each alone. Their full
 * sentences print once, higher on the page.
 */
export function LaterTags() {
  return (
    <>
      <SampleLabel text={home.recordingShort} first={false} />
      <SampleLabel text={shared.sampleLabel} first={false} />
    </>
  );
}

/** For the section that holds them: the two sentences its tags stand for. */
export const laterTagsDescribedBy = `${recordingNoteId} ${sampleNoteId}`;
