"use client";

import { useEffect, useRef, useState } from "react";
import { home } from "@/site/content/home";
import { registry } from "@/site/kit/registry";
import { Widget } from "@/site/kit/Widget";
import { TestIntuition, type TestIntuitionAnswers } from "@/site/lesson/parts";
import { buttonClasses } from "@/site/ui/ButtonLink";
import { Stage } from "@/site/ui/Stage";
import { LaterTags } from "./LaterTags";
import { withoutVerdict } from "./sentences";
import styles from "./WrongPick.module.css";

const w = home.wrong;

const answers: TestIntuitionAnswers = [
  {
    key: "a",
    text: w.answers.a,
    right: false,
    why: withoutVerdict(w.explain.a),
  },
  {
    key: "b",
    text: w.answers.b,
    right: false,
    why: withoutVerdict(w.explain.b),
  },
  { key: "c", text: w.answers.c, right: true, why: withoutVerdict(w.right) },
  {
    key: "d",
    text: w.answers.d,
    right: false,
    why: withoutVerdict(w.explain.d),
  },
];

/**
 * The stage of "A wrong pick is a step": its title and tags in its head,
 * then the payment-order Widget, held for the question until a pick, then
 * the Test intuition. A wrong pick lets the Chatbot's hand draw the bank's
 * slot only, up to its 5,000, so Maya's share stays open; the right pick
 * draws the whole split. "Ask it again" starts over. Nothing is counted.
 */
export function WrongPickLive() {
  const [round, setRound] = useState(0);
  const [pick, setPick] = useState<"none" | "wrong" | "right">("none");
  const picked = pick !== "none";
  const question = useRef<HTMLDivElement>(null);
  // After "Ask it again" the button hides, so focus goes to the first answer.
  useEffect(() => {
    if (round > 0) question.current?.querySelector("button")?.focus();
  }, [round]);
  return (
    <Stage title={registry["sale-split"].title} tag={<LaterTags />}>
      <div className={styles.play}>
        <Widget
          key={round}
          id="sale-split"
          controls={[]}
          start={{ price: 8_000, loan: 5_000 }}
          lay="flat"
          build={
            pick === "right" ? "done" : pick === "wrong" ? "first" : "plan"
          }
          headingLevel={3}
          showTitle={false}
        />
        <p
          className={styles.drawn}
          data-shown={picked || undefined}
          aria-hidden={!picked}
        >
          {w.drawn}
        </p>
        <div ref={question}>
          <TestIntuition
            key={round}
            question={w.question}
            answers={answers}
            hint={w.hint}
            onPick={(_, right) => setPick(right ? "right" : "wrong")}
          />
        </div>
        <p className={styles.note}>{w.note}</p>
        <div className={styles.resetRow} data-shown={picked || undefined}>
          <button
            type="button"
            className={buttonClasses("quiet")}
            aria-hidden={!picked}
            tabIndex={picked ? undefined : -1}
            onClick={() => {
              setPick("none");
              setRound((n) => n + 1);
            }}
          >
            {w.reset}
          </button>
        </div>
      </div>
    </Stage>
  );
}
