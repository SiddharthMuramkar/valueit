import type { CSSProperties, ReactNode } from "react";
import { widgetsPage } from "@/site/content/widgets";
import { registry } from "@/site/kit/registry";
import type { WidgetId } from "@/site/kit/types";
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { Stage } from "@/site/ui/Stage";
import { StickyColumn } from "@/site/ui/StickyColumn";
import { LabelTag, sampleNoteId } from "@/site/ui/Tag";
import styles from "./SampleRow.module.css";

type Props = {
  anchor: string;
  widget: WidgetId;
  name: string;
  sentence: string;
  /** Words under the sentence: a caveat, or the recorded sentences. */
  aside?: ReactNode;
  title: string;
  /** The Widget, with the line that answers as its last row, and the instruction at its grip. */
  children: ReactNode;
  onReset: () => void;
};

/**
 * One sample on /widgets: its name, its sentence and any caveat on the left,
 * staying in view beside the stage from a 64rem page; the stage from the
 * split line, carrying the Sample tag alone (the opening says the sentence
 * once, and the section points at it) and Reset. In one column: name,
 * sentence, stage.
 */
export function SampleRow({
  anchor,
  widget,
  name,
  sentence,
  aside,
  title,
  children,
  onReset,
}: Props) {
  const nameId = `${anchor}-name`;
  const aspect = registry[widget].aspect.wide;
  return (
    <section
      id={anchor}
      aria-labelledby={nameId}
      aria-describedby={sampleNoteId}
      className={styles.row}
      data-sample={anchor}
      style={{ "--aspect": aspect } as CSSProperties}
    >
      <StickyColumn className={styles.text}>
        <Heading level={2} size="title" id={nameId}>
          {name}
        </Heading>
        <Prose size="lead">
          <p>{sentence}</p>
        </Prose>
        {aside}
      </StickyColumn>
      <div className={styles.stage}>
        <Stage
          title={title}
          tag={<LabelTag text={widgetsPage.sampleLabel} first={false} />}
          reset={{ label: widgetsPage.reset, onReset }}
        >
          {children}
        </Stage>
      </div>
    </section>
  );
}

/** The line at the movable amount; it leaves after the first move, its space kept. */
export function Instruction({ text, gone }: { text: string; gone: boolean }) {
  return (
    <p
      className={styles.instruction}
      data-gone={gone || undefined}
      aria-hidden={gone || undefined}
    >
      <span className={styles.leader} aria-hidden="true" />
      {text}
    </p>
  );
}
