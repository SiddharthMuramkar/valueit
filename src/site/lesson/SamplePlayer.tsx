"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { sampleLesson as t } from "@/site/content/sample-lesson";
import { LinkedScope } from "@/site/kit/linked/LinkedScope";
import { registry } from "@/site/kit/registry";
import { startingValues } from "@/site/kit/state";
import type { WidgetHandle } from "@/site/kit/types";
import { Widget } from "@/site/kit/Widget";
import { Conversation } from "./Conversation";
import { fill, withoutVerdict } from "./fill";
import { motionAllowed, narrowQuery, useMedia } from "./media";
import { PartNav } from "./PartNav";
import {
  LessonButton,
  lessonWords,
  RecordingLabel,
  TestIntuition,
  type TestIntuitionAnswers,
  WidgetTabs,
} from "./parts";
import {
  type Act,
  type AnswerKey,
  firstPlace,
  type Move,
  move,
  type Place,
  rightAnswer,
  screenOf,
  type WidgetTabId,
} from "./player";
import styles from "./SamplePlayer.module.css";

const answers = t.test.answers.map((answer) => {
  const right = answer.key === rightAnswer;
  const line = right
    ? t.test.right
    : t.test.explain[answer.key as Exclude<AnswerKey, "c">];
  return {
    key: answer.key,
    text: answer.text,
    right,
    why: withoutVerdict(
      line,
      right ? lessonWords.right : lessonWords.notThisOne,
    ),
  };
}) as unknown as TestIntuitionAnswers;

/** Where the payment-order Widget starts, read from the kit's own controls. */
const splitValues = startingValues(registry["sale-split"].controls);
const splitStart = {
  loan: splitValues.loan ?? 0,
  price: splitValues.price ?? 0,
};

type Played = {
  place: Place;
  /** Counts arrivals by Next, Previous, a tab or Go on; not picks. */
  visit: number;
};

/**
 * The sample Lesson, played by the visitor one part at a time. Each part sets
 * the screen to a known state (see player.ts); the Widgets stay the
 * visitor's to move in every part. Nothing advances by itself and nothing
 * here calls the Chatbot: every word is written ahead.
 */
export function SamplePlayer() {
  const [played, setPlayed] = useState<Played>({ place: firstPlace, visit: 0 });
  const { place, visit } = played;
  const screen = useMemo(() => screenOf(place), [place]);
  const test = screen.test;
  const [chosenTab, setChosenTab] = useState<{
    visit: number;
    part: number;
    tab: WidgetTabId;
  } | null>(null);

  const panelId = useId();
  const narrow = useMedia(narrowQuery);
  const splitRef = useRef<WidgetHandle>(null);
  const sheetRef = useRef<WidgetHandle>(null);
  const splitNow = useRef(splitStart);
  const settled = useRef<Promise<unknown>>(Promise.resolve());
  const turnsRef = useRef<HTMLDivElement>(null);
  const ownRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const testRef = useRef<HTMLDivElement>(null);
  const focusOwn = useRef(false);

  const play = useCallback(
    (step: Move, then?: { focusOwn?: boolean }) => {
      const next = move(place, step);
      if (next === place) return;
      const arrival = step.type !== "act";
      const update = () =>
        setPlayed((was) => ({
          place: next,
          visit: arrival ? was.visit + 1 : was.visit,
        }));
      focusOwn.current = then?.focusOwn ?? false;
      if (
        arrival &&
        motionAllowed() &&
        typeof document.startViewTransition === "function"
      ) {
        const shift = document.startViewTransition(() => flushSync(update));
        settled.current = shift.finished.catch(() => undefined);
      } else {
        settled.current = Promise.resolve();
        update();
      }
    },
    [place],
  );

  const doAct = (act: Act) => play({ type: "act", act });

  // On entering a part: the amounts it needs, set once the step has settled,
  // so the Chatbot's hand never moves in the middle of a transition.
  const amounts = screen.split.amounts;
  const highlight = screen.sheet?.highlight.join(" ") ?? "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on arrival in a part, not on every amount
  useEffect(() => {
    let live = true;
    settled.current.then(() => {
      if (!live) return;
      const split = splitRef.current;
      if (split && amounts) {
        if (
          splitNow.current.loan !== amounts.loan ||
          (amounts.by === "page" && splitNow.current.price !== amounts.price)
        ) {
          split.reset();
          splitNow.current = splitStart;
        }
        if (splitNow.current.price !== amounts.price) {
          split.set("price", amounts.price, "chatbot");
        }
      }
      sheetRef.current?.highlight(highlight ? highlight.split(" ") : []);
    });
    return () => {
      live = false;
    };
  }, [visit, screen.part]);

  const point = screen.split.point;
  useEffect(() => {
    splitRef.current?.point(point);
  }, [point]);

  // Wide screens scroll each pane inside itself. On arrival in a part, its
  // own words go to the top of the conversation; after a press inside it,
  // the conversation shows its newest line. The question is kept in view in
  // the Widget pane. After Go on or Start again, focus goes to the new words.
  const arrival = `${visit}-${screen.part}`;
  const lastArrival = useRef(arrival);
  const said = `${screen.turns.length}-${test?.hint}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the part or what was said changes
  useLayoutEffect(() => {
    const arrived = lastArrival.current !== arrival;
    lastArrival.current = arrival;
    const turns = turnsRef.current;
    const own = ownRef.current;
    if (turns && own) {
      if (arrived) turns.scrollTop += top(own) - top(turns) - 24;
      else turns.scrollTop = turns.scrollHeight;
      if (focusOwn.current) {
        focusOwn.current = false;
        own.focus({ preventScroll: true });
      }
    }
    const pane = paneRef.current;
    const question = testRef.current;
    if (!pane) return;
    if (!question) {
      if (arrived) pane.scrollTop = 0;
      return;
    }
    const room = pane.getBoundingClientRect();
    const asked = question.getBoundingClientRect();
    if (asked.bottom > room.bottom) {
      pane.scrollTop += Math.min(
        asked.bottom - room.bottom + 24,
        asked.top - room.top - 16,
      );
    }
  }, [arrival, said]);

  const tab =
    chosenTab && chosenTab.visit === visit && chosenTab.part === screen.part
      ? chosenTab.tab
      : screen.tab;
  const lay = narrow ? "flat" : screen.split.lay;
  const part = t.parts[screen.part - 1];

  const lessonPanel = (
    <div className={styles.panel}>
      <Widget
        id="sale-split"
        ref={splitRef}
        controls={["price"]}
        showTitle={false}
        headingLevel={2}
        lay={lay}
        build={
          screen.split.drawn === "all"
            ? "done"
            : screen.split.drawn === "bank"
              ? "first"
              : "plan"
        }
        onChange={(values) => {
          splitNow.current = { loan: values.loan, price: values.price };
        }}
      />
      {test ? (
        <div className={styles.test} ref={testRef}>
          {screen.split.drawn !== "none" ? (
            <p className={styles.drawn}>{t.test.drawn}</p>
          ) : null}
          <TestIntuition
            key={visit}
            question={t.test.question}
            answers={answers}
            hint={t.test.hint}
            defaultPicks={test.picks}
            onPick={(key) => doAct({ type: "pick", key: key as AnswerKey })}
            onStuck={() => doAct({ type: "stuck" })}
          />
          <p className={styles.note}>{t.test.note}</p>
        </div>
      ) : null}
    </div>
  );

  const tabs = [
    { id: "lesson", label: t.tabs.lesson, panel: lessonPanel },
    ...(screen.sheet
      ? [
          {
            id: "built",
            label: t.tabs.built,
            builtForYou: true,
            panel: (
              <div className={styles.panel}>
                <Widget
                  id="balance-sheet"
                  ref={sheetRef}
                  controls={["own"]}
                  showTitle={false}
                  headingLevel={2}
                  lay={narrow ? "flat" : "stand"}
                  arrival="now"
                />
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className={styles.player}>
      <p className={styles.device}>{t.device}</p>
      <LinkedScope>
        <div
          id={panelId}
          role="tabpanel"
          aria-label={fill(t.a11y.screen, { n: screen.part, name: part.name })}
          className={styles.frame}
        >
          <div className={styles.strip}>
            <RecordingLabel text={t.strip.recording} />
            <p className={styles.counter}>
              {fill(t.strip.counter, { n: screen.part })}
            </p>
          </div>
          <div className={styles.bar}>
            <p className={styles.barTitle}>{t.topbar}</p>
            <p className={styles.notes}>{fill(t.notes, { count: 0 })}</p>
          </div>
          <section className={styles.chat} aria-label={t.a11y.chatPane}>
            <div className={styles.turns} ref={turnsRef}>
              <Conversation
                screen={screen}
                ownRef={ownRef}
                actions={{
                  save: () => doAct({ type: "save" }),
                  goOn: () => play({ type: "goOn" }, { focusOwn: true }),
                  restart: () => play({ type: "restart" }, { focusOwn: true }),
                }}
              />
            </div>
            <MessageBox />
          </section>
          <section
            ref={paneRef}
            className={styles.pane}
            aria-label={t.a11y.widgetPane}
            data-stage=""
          >
            <WidgetTabs
              tabs={tabs}
              selected={tab}
              onSelect={(id) =>
                setChosenTab({
                  visit,
                  part: screen.part,
                  tab: id as WidgetTabId,
                })
              }
            />
          </section>
        </div>
      </LinkedScope>
      <PartNav
        part={screen.part}
        panelId={panelId}
        onGo={(n) => play({ type: "go", part: n })}
        onPrevious={() => play({ type: "previous" })}
        onNext={() => play({ type: "next" })}
      />
    </div>
  );
}

function top(element: Element): number {
  return element.getBoundingClientRect().top;
}

/** The product's message box, shown closed: a recording takes no words. */
function MessageBox() {
  const closedId = useId();
  return (
    <div className={styles.messageBox}>
      <div className={styles.messageRow}>
        <input
          className={styles.messageField}
          type="text"
          disabled
          placeholder={t.messageBox.placeholder}
          aria-label={t.messageBox.placeholder}
          aria-describedby={closedId}
        />
        <LessonButton kind="send" disabled />
      </div>
      <p id={closedId} className={styles.closed}>
        {t.messageBox.closed}
      </p>
    </div>
  );
}
