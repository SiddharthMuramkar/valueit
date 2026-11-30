"use client";

import { useEffect, useRef, useState } from "react";
import { type RecordedRun, widgetsPage } from "@/site/content/widgets";
import { useLinked } from "@/site/kit/linked/context";
import { LinkedScope } from "@/site/kit/linked/LinkedScope";
import { Term } from "@/site/kit/linked/Term";
import { registry } from "@/site/kit/registry";
import { startingValues } from "@/site/kit/state";
import { amountsOf, names } from "@/site/kit/sums/links";
import { balanceSheetFigures } from "@/site/kit/sums/widgets/balance-sheet";
import type { Values, WidgetHandle } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";
import { RecordingLabel } from "@/site/lesson/parts/RecordingLabel";
import { ResultSentence } from "@/site/ui/ResultSentence";
import { amount } from "./figures";
import { fill } from "./fill";
import { Instruction, SampleRow } from "./SampleRow";
import styles from "./SampleRow.module.css";
import { linkedSample, type Result } from "./samples";

const t = widgetsPage.linked;

/** The seventh sample: three recorded sentences whose words light the balance sheet. */
export function LinkedSample() {
  return (
    <LinkedScope>
      <Linked />
    </LinkedScope>
  );
}

function Linked() {
  const def = registry[linkedSample.widget];
  const start = startingValues(def.controls, linkedSample.start);
  const handle = useRef<WidgetHandle>(null);
  const [values, setValues] = useState<Values>(start);
  const [moved, setMoved] = useState(false);
  const linked = useLinked();
  const active = linked?.active ?? null;
  const clear = linked?.clear;

  // Escape lets go of a lit word, wherever focus is.
  useEffect(() => {
    if (!active || !clear) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") clear();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, clear]);

  const lit = active
    ? amountsOf(def.model(values)).find((each) => names(active, each))
    : undefined;
  const f = balanceSheetFigures(values);
  const result: Result = lit
    ? {
        template: t.result,
        figures: { label: lit.name, amount: amount(lit.value) },
        strong: ["label"],
      }
    : {
        template: t.resultRest,
        figures: {
          total: amount(f.Owns),
          left: amount(f["Left for Maya"]),
        },
      };

  return (
    <SampleRow
      anchor={linkedSample.anchor}
      widget={linkedSample.widget}
      name={t.name}
      sentence={t.sentence}
      aside={
        <div className={styles.recording}>
          <RecordingLabel text={t.recordingLabel} />
          <div className={styles.recorded}>
            {t.recorded.map((runs) => (
              <p key={runs[0].text}>
                {runs.map((run: RecordedRun) =>
                  run.term ? (
                    <Term key={run.text} k={run.term}>
                      {run.text}
                    </Term>
                  ) : (
                    run.text
                  ),
                )}
              </p>
            ))}
          </div>
          <Instruction text={lit ? t.release : t.instruction} gone={false} />
        </div>
      }
      title={t.title}
      onReset={() => {
        handle.current?.reset();
        clear?.();
        setValues(start);
        setMoved(false);
      }}
      result={
        <ResultSentence>{fill(result, Boolean(lit) || moved)}</ResultSentence>
      }
    >
      <Widget
        id={linkedSample.widget}
        ref={handle}
        controls={linkedSample.controls}
        headingLevel={3}
        showTitle={false}
        announce={false}
        onChange={(next) => {
          setValues(next);
          setMoved(true);
        }}
      />
    </SampleRow>
  );
}
