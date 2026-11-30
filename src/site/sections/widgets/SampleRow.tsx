import type { CSSProperties, ReactNode } from "react";
import { widgetsPage } from "@/site/content/widgets";
import { registry } from "@/site/kit/registry";
import type { WidgetId } from "@/site/kit/types";
import { Heading } from "@/site/ui/Heading";
import { Stage } from "@/site/ui/Stage";
import styles from "./SampleRow.module.css";
import { sampleOrder } from "./samples";

type Props = {
  anchor: string;
  widget: WidgetId;
  name: string;
  sentence: string;
  /** Words under the sentence: a caveat, or the recorded sentences. */
  aside?: ReactNode;
  title: string;
  /** The Widget and the instruction at its grip. */
  children: ReactNode;
  result: ReactNode;
  onReset: () => void;
};

/**
 * One sample on /widgets: its name, one sentence and the result sentence on
 * the left; the stage from the split line. In one column: name, sentence,
 * stage, result.
 */
export function SampleRow({
  anchor,
  widget,
  name,
  sentence,
  aside,
  title,
  children,
  result,
  onReset,
}: Props) {
  const nameId = `${anchor}-name`;
  const aspect = registry[widget].aspect.wide;
  return (
    <section
      id={anchor}
      aria-labelledby={nameId}
      className={styles.row}
      data-sample={anchor}
      style={{ "--aspect": aspect } as CSSProperties}
    >
      <div className={styles.text}>
        <div className={styles.head}>
          <Heading level={2} size="title" id={nameId}>
            {name}
          </Heading>
          <p className={styles.sentence}>{sentence}</p>
          {aside}
        </div>
        <div className={styles.result}>{result}</div>
      </div>
      <div className={styles.stage}>
        <Stage
          title={title}
          slot={
            <div className={styles.slot}>
              <SampleLabel short={anchor !== sampleOrder[0].anchor} />
              <button type="button" className={styles.reset} onClick={onReset}>
                {widgetsPage.reset}
              </button>
            </div>
          }
        >
          {children}
        </Stage>
      </div>
    </section>
  );
}

/**
 * "Sample." at 640, the rest quiet, after a dashed mark: not real yet. The
 * full sentence once, on the first row; "Sample." alone after it.
 */
function SampleLabel({ short }: { short: boolean }) {
  const [first, ...rest] = widgetsPage.sampleLabel.split(". ");
  return (
    <p className={styles.sample}>
      <span className={styles.dashed} aria-hidden="true" />
      <span>
        <strong>{first}.</strong>
        {short ? null : ` ${rest.join(". ")}`}
      </span>
    </p>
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
