"use client";

import { useState } from "react";
import { home } from "@/site/content/home";
import { shared } from "@/site/content/shared";
import { Widget } from "@/site/kit/Widget";
import { Stage } from "@/site/ui/Stage";
import styles from "./Hero.module.css";
import { SampleLabel } from "./SampleLabel";
import { hero, heroSentence } from "./sentences";

/**
 * The hero's stage: the balance sheet with the bank loan as its one movable
 * amount, the instruction at its grip, and, as the Widget's own last line,
 * what the visitor's change did. Its Sample tag is the first on Home, so it
 * prints the full sentence. Everything renders whole on the server.
 */
export function HeroLive() {
  const [loan, setLoan] = useState<number>(hero.restLoan);
  const [moved, setMoved] = useState(false);
  const said = heroSentence(loan);
  return (
    <div className={styles.stageArea}>
      <Stage
        title={<span className={styles.title}>{home.hero.widgetTitle}</span>}
        titleLevel={2}
        tag={<SampleLabel text={shared.sampleLabel} first />}
      >
        <div className={styles.play}>
          <p
            className={styles.instruction}
            data-moved={moved || undefined}
            aria-hidden={moved || undefined}
          >
            <UpDownIcon />
            {home.hero.instruction}
          </p>
          <Widget
            id="balance-sheet"
            controls={["loan"]}
            start={{ loan: hero.restLoan }}
            showTitle={false}
            headingLevel={3}
            className={styles.widget}
            answer={
              <>
                {said.before}
                {said.strong ? <strong>{said.strong}</strong> : null}
                {said.after}
              </>
            }
            onChange={(values) => {
              setLoan(values.loan);
              setMoved(true);
            }}
          />
        </div>
      </Stage>
    </div>
  );
}

function UpDownIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={styles.icon}
    >
      <path d="M12 3.5v17M7.5 8 12 3.5 16.5 8M7.5 16l4.5 4.5 4.5-4.5" />
    </svg>
  );
}
