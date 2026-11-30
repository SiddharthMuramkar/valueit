"use client";

import { useId, useState } from "react";
import a11y from "./a11y.module.css";
import { Icon } from "./icons";
import { LessonButton } from "./LessonButton";
import styles from "./TestIntuition.module.css";
import {
  canPick,
  reduceTestIntuition,
  startTestIntuition,
  type TestIntuitionAnswer,
  type TestIntuitionAnswers,
  verdictOf,
} from "./test-intuition-state";
import { lessonWords } from "./words";

/**
 * One question, four answers, one right. A wrong pick is marked "Not this
 * one" with a broken edge and its reason, and the rest stay open; the right
 * pick is marked "Right" with a tick and ends it. "I'm stuck" shows the hint
 * before the answer is found. There is no score and no count of tries.
 */
export function TestIntuition({
  question,
  answers,
  hint,
  defaultPicks,
  onPick,
  onStuck,
}: {
  question: string;
  answers: TestIntuitionAnswers;
  /** Shown by "I'm stuck". It never gives the answer away. */
  hint?: string;
  /** Picks already made when it first shows, oldest first. */
  defaultPicks?: readonly string[];
  onPick?: (key: string, right: boolean) => void;
  onStuck?: () => void;
}) {
  const [state, setState] = useState(() =>
    startTestIntuition(answers, defaultPicks),
  );
  // What the polite status says: only results picked here, never on load.
  const [said, setSaid] = useState("");
  const id = useId();

  function pick(answer: TestIntuitionAnswer) {
    const next = reduceTestIntuition(state, { type: "pick", key: answer.key });
    if (next === state) return;
    setState(next);
    const verdict = answer.right ? lessonWords.right : lessonWords.notThisOne;
    setSaid(`${verdict}. ${answer.why}`);
    onPick?.(answer.key, answer.right);
  }

  function toggleHint() {
    const next = reduceTestIntuition(state, { type: "toggleHint" });
    if (next === state) return;
    setState(next);
    if (next.hintOpen) onStuck?.();
  }

  return (
    <fieldset className={styles.testIntuition}>
      <legend className={styles.legend}>
        <span className={styles.kicker}>{lessonWords.testIntuition}</span>
        <span className={styles.question}>{question}</span>
      </legend>

      <div className={styles.answers}>
        {answers.map((answer) => {
          const verdict = verdictOf(state, answer.key);
          const open = canPick(state, answer.key);
          const whyId = `${id}-why-${answer.key}`;
          return (
            <div
              key={answer.key}
              className={styles.answer}
              data-verdict={verdict ?? undefined}
              data-closed={open ? undefined : true}
            >
              <button
                type="button"
                className={styles.pick}
                aria-disabled={open ? undefined : true}
                aria-describedby={verdict ? whyId : undefined}
                onClick={() => pick(answer)}
              >
                <span
                  className={styles.keyCell}
                  aria-hidden={verdict ? "true" : undefined}
                >
                  <span className={styles.key}>
                    {verdict === "right" ? (
                      <Icon name="tick" />
                    ) : verdict === "wrong" ? (
                      <Icon name="cross" />
                    ) : (
                      answer.key
                    )}
                  </span>
                </span>
                <span className={styles.text}>
                  {answer.text}
                  {verdict ? (
                    <span className={styles.verdict}>
                      {verdict === "right"
                        ? lessonWords.right
                        : lessonWords.notThisOne}
                    </span>
                  ) : null}
                </span>
              </button>
              {verdict ? (
                <p id={whyId} className={styles.why}>
                  {answer.why}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {hint && !state.done ? (
        <div className={styles.stuck}>
          <LessonButton
            kind="stuck"
            expanded={state.hintOpen}
            onClick={toggleHint}
          />
        </div>
      ) : null}
      {hint && state.hintOpen && !state.done ? (
        <p className={styles.hint}>
          <span className={styles.hintLabel}>{lessonWords.hint}</span>
          <span className={styles.hintWords}>{hint}</span>
        </p>
      ) : null}

      <output className={a11y.srOnly}>{said}</output>
    </fieldset>
  );
}
