"use client";

import { type Ref, useId, useState } from "react";
import { sampleLesson as t } from "@/site/content/sample-lesson";
import { LinkedContext } from "@/site/kit/linked/context";
import styles from "./Conversation.module.css";
import { fill } from "./fill";
import {
  KeepList,
  LessonButton,
  lessonWords,
  Speech,
  StudentAct,
  ThinkingMark,
  WidgetLink,
} from "./parts";
import type {
  AnswerKey,
  ChatbotLine,
  Screen,
  Turn,
  WidgetTabId,
} from "./player";
import { Recorded } from "./Recorded";

const lines: Record<ChatbotLine, string> = {
  one: t.script.one.chatbot,
  four: t.script.four.chatbot,
  five: t.script.five.chatbot,
  six: t.script.six.chatbot,
  explainA: t.test.explain.a,
  explainD: t.test.explain.d,
  seven: t.script.seven.chatbot,
  eight: t.script.eight.chatbot,
};

const markers = { one: t.script.one.marker, four: t.script.four.marker };

/** The tab each marker brings forward. */
const markerTabs = { one: "lesson", four: "built" } as const satisfies Record<
  keyof typeof markers,
  WidgetTabId
>;

const answerText = Object.fromEntries(
  t.test.answers.map((answer) => [answer.key, answer.text]),
) as Record<AnswerKey, string>;

export type ConversationActions = {
  save: () => void;
  goOn: () => void;
  restart: () => void;
  showTab: (tab: WidgetTabId) => void;
};

/**
 * The conversation so far, oldest first. Earlier parts' words stay for the
 * wide screen; below 64rem only this part's own words show. Coloured words
 * light their blocks only in this part's own words, so the page keeps a few
 * tab stops, not dozens.
 */
export function Conversation({
  screen,
  actions,
  ownRef,
}: {
  screen: Screen;
  actions: ConversationActions;
  /** The first of this part's own turns, for focus after Go on. */
  ownRef: Ref<HTMLDivElement>;
}) {
  return (
    <>
      {screen.turns.map((turn, at) => {
        const own = at >= screen.ownFrom;
        const after = screen.turns[at - 1];
        const view = (
          <TurnView
            turn={turn}
            followsChatbot={after?.kind === "chatbot" && at !== screen.ownFrom}
            actions={actions}
          />
        );
        return (
          <div
            key={turn.id}
            ref={at === screen.ownFrom ? ownRef : undefined}
            tabIndex={at === screen.ownFrom ? -1 : undefined}
            className={styles.turn}
            data-earlier={own ? undefined : ""}
            data-kind={turn.kind}
          >
            {own ? view : <LinkedContext value={null}>{view}</LinkedContext>}
          </div>
        );
      })}
    </>
  );
}

function TurnView({
  turn,
  followsChatbot,
  actions,
}: {
  turn: Turn;
  followsChatbot: boolean;
  actions: ConversationActions;
}) {
  switch (turn.kind) {
    case "chatbot": {
      const marker = turn.marker;
      return (
        <>
          <Speech who="chatbot" showWho={!followsChatbot}>
            <p>
              <Recorded text={lines[turn.line]} />
            </p>
          </Speech>
          {marker ? (
            <p className={styles.marker}>
              <WidgetLink onShow={() => actions.showTab(markerTabs[marker])}>
                {markers[marker]}
              </WidgetLink>
            </p>
          ) : null}
        </>
      );
    }
    case "student":
      return (
        <>
          <Speech who="student">{t.script.three.student}</Speech>
          <p className={styles.studentNote}>{t.studentNote}</p>
        </>
      );
    case "thinking":
      return (
        <Speech who="chatbot" showWho={false}>
          <ThinkingMark words={t.script.three.thinking} />
        </Speech>
      );
    case "pressed":
      return (
        <StudentAct>
          {fill(t.pressed, { button: lessonWords.stuck })}
        </StudentAct>
      );
    case "picked":
      return (
        <StudentAct>
          {fill(t.picked, { answer: answerText[turn.answer] })}
        </StudentAct>
      );
    case "save":
      return <SaveNote saved={turn.saved} onSave={actions.save} />;
    case "goOn":
      return (
        <div className={styles.row}>
          <LessonButton kind="goOn" onClick={actions.goOn} />
        </div>
      );
    case "skipped":
      return <p className={styles.quiet}>{t.script.eight.skipped}</p>;
    case "divider":
      return <hr className={styles.divider} />;
    case "keep":
      return <KeepList items={t.keep} level={2} />;
    case "ownLine":
      return <OwnLine saved={turn.saved} onSave={actions.save} />;
    case "end":
      return (
        <div className={styles.end}>
          <p className={styles.quiet}>{t.script.eight.end}</p>
          <button
            type="button"
            className={styles.restart}
            onClick={actions.restart}
          >
            {t.controls.restart}
          </button>
        </div>
      );
  }
}

/** "Save as Note" in a recording: it says plainly that nothing is saved. */
function SaveNote({ saved, onSave }: { saved: boolean; onSave: () => void }) {
  return (
    <div className={styles.save}>
      <LessonButton kind="saveNote" onClick={onSave} />
      <p className={styles.savedHere} aria-live="polite">
        {saved ? t.savedHere : ""}
      </p>
    </div>
  );
}

function OwnLine({ saved, onSave }: { saved: boolean; onSave: () => void }) {
  const id = useId();
  const [line, setLine] = useState("");
  return (
    <div className={styles.ownLine}>
      <label className={styles.ownLabel} htmlFor={id}>
        {t.script.eight.ownLine}
      </label>
      <input
        id={id}
        className={styles.field}
        type="text"
        autoComplete="off"
        value={line}
        onChange={(event) => setLine(event.currentTarget.value)}
      />
      <SaveNote saved={saved} onSave={onSave} />
    </div>
  );
}
