import type { ReactNode } from "react";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { registry } from "@/site/kit/registry";
import type { WidgetId } from "@/site/kit/types";
import { Stage } from "@/site/ui/Stage";
import { recordingNoteId, sampleNoteId } from "@/site/ui/Tag";
import styles from "./LaterStage.module.css";
import { SampleLabel } from "./SampleLabel";

/**
 * The stage of a later recording on Home, a sample Widget on it: the
 * Widget's title in its head, so the Widget hides its own, and the
 * "Recording" and "Sample" tags, each alone; then its parts, --s4 apart.
 * The full sentences print once, higher on the page.
 */
export function LaterStage({
  widget,
  children,
}: {
  /** The Widget on the stage, whose title the head shows. */
  widget: WidgetId;
  children: ReactNode;
}) {
  return (
    <Stage
      title={registry[widget].title}
      tag={
        <>
          <SampleLabel text={home.recordingShort} first={false} />
          <SampleLabel text={shared.sampleLabel} first={false} />
        </>
      }
    >
      <div className={styles.parts}>{children}</div>
    </Stage>
  );
}

/** For the section that holds one: the two sentences its tags stand for. */
export const laterStageDescribedBy = `${recordingNoteId} ${sampleNoteId}`;
