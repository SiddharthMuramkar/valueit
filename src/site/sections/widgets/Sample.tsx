"use client";

import { useRef, useState } from "react";
import { widgetsPage } from "@/site/content/widgets";
import { registry } from "@/site/kit/registry";
import { startingValues } from "@/site/kit/state";
import type { Values, WidgetHandle } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";
import { ResultSentence } from "@/site/ui/ResultSentence";
import { fill } from "./fill";
import { Instruction, SampleRow } from "./SampleRow";
import styles from "./SampleRow.module.css";
import { type SampleKey, samples } from "./samples";

/**
 * A playable sample: the Widget resting already proving its point, one
 * amount to move, and the result sentence rewritten with the visitor's
 * figures after each move.
 */
export function Sample({ which }: { which: Exclude<SampleKey, "linked"> }) {
  const sample = samples.find((each) => each.key === which);
  if (!sample) throw new Error(`No sample named ${which}`);
  const t = widgetsPage[which];
  const start = startingValues(registry[sample.widget].controls, sample.start);
  const handle = useRef<WidgetHandle>(null);
  const [values, setValues] = useState<Values>(start);
  const [moved, setMoved] = useState(false);

  return (
    <SampleRow
      anchor={sample.anchor}
      widget={sample.widget}
      name={t.name}
      sentence={t.sentence}
      aside={"idea" in t ? <p className={styles.aside}>{t.idea}</p> : undefined}
      title={t.title}
      onReset={() => {
        handle.current?.reset();
        setValues(start);
        setMoved(false);
      }}
      result={
        <ResultSentence>{fill(sample.result(values), moved)}</ResultSentence>
      }
    >
      <Widget
        id={sample.widget}
        ref={handle}
        controls={sample.controls}
        start={sample.start}
        headingLevel={3}
        showTitle={false}
        announce={false}
        onChange={(next) => {
          setValues(next);
          setMoved(true);
        }}
      />
      <Instruction text={t.instruction} gone={moved} />
    </SampleRow>
  );
}
