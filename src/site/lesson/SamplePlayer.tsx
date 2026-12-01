"use client";

import {
  type KeyboardEvent,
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
import { Heading } from "@/site/ui/Heading";
import { Prose } from "@/site/ui/Prose";
import { recordingNoteId } from "@/site/ui/Tag";
import { Conversation } from "./Conversation";
import { fill, withoutVerdict } from "./fill";
import { partKeyMove } from "./keys";
import { motionAllowed, narrowQuery, useMedia } from "./media";
import { PartNav } from "./PartNav";
import {
  LessonButton,
  lessonWords,
  MessageBox,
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
  /** Counts arrivals by Next, Previous, a step, a key or Go on; not picks. */
  visit: number;
};

/**
 * The sample Lesson, played by the visitor one part at a time. Each part sets
 * the screen to a known state (see player.ts); the Widgets stay the
 * visitor's to move in every part. Nothing advances by itself and nothing
 * here calls the Chatbot: every word is written ahead.
 *
 * The controls sit in the frame's strip. Left and Right, and 1 to 8, work
 * while focus is anywhere inside the player, except in a field, a coloured
 * word or a Widget, which keep their keys.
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

  const whereId = useId();
  const narrow = useMedia(narrowQuery);
  const splitRef = useRef<WidgetHandle>(null);
  const sheetRef = useRef<WidgetHandle>(null);
  const splitNow = useRef(splitStart);
  const settled = useRef<Promise<unknown>>(Promise.resolve());
  const playerRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const turnsRef = useRef<HTMLDivElement>(null);
  const ownRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const testRef = useRef<HTMLDivElement>(null);
  const focusOwn = useRef(false);
  const keepFocus = useRef(false);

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
      // Focus inside the player stays inside it, even when what had it
      // belongs to the part being left.
      keepFocus.current =
        playerRef.current?.contains(document.activeElement) ?? false;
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

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = partKeyMove(event.nativeEvent);
    if (!step) return;
    event.preventDefault();
    play(step);
  };

  // From a 64rem page the strip stays under the header. The page keeps a
  // control that takes focus clear of it by the strip's height, however its
  // words wrap.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const root = document.documentElement;
    const measure = new ResizeObserver(() => {
      root.style.setProperty("--sample-strip", `${strip.offsetHeight}px`);
    });
    measure.observe(strip);
    return () => {
      measure.disconnect();
      root.style.removeProperty("--sample-strip");
    };
  }, []);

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
  // the Widget pane. After Go on or Start again, focus goes to the new words,
  // and so it does when what had focus went with the part it belonged to.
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
      const lost =
        keepFocus.current &&
        !playerRef.current?.contains(document.activeElement);
      if (focusOwn.current || lost) own.focus({ preventScroll: true });
    }
    focusOwn.current = false;
    keepFocus.current = false;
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
    // The keys are heard here, from whatever inside the player has focus;
    // the player itself takes no focus.
    // biome-ignore lint/a11y/noStaticElementInteractions: listens for keys pressed on the buttons and words inside it
    <div ref={playerRef} className={styles.player} onKeyDown={onKeyDown}>
      <p className={styles.device}>{t.device}</p>
      <LinkedScope>
        <div className={styles.frame}>
          <div ref={stripRef} className={styles.strip}>
            <div className={styles.where}>
              <RecordingLabel text={t.strip.recording} first />
              <p className={styles.counter}>
                <span id={whereId}>
                  {fill(t.strip.counter, { n: screen.part })}
                </span>
                <span className={styles.dot} aria-hidden="true">
                  ·
                </span>
                <span className={styles.name}>{part.name}</span>
              </p>
            </div>
            <PartNav
              part={screen.part}
              whereId={whereId}
              onGo={(n) => play({ type: "go", part: n })}
              onPrevious={() => play({ type: "previous" })}
              onNext={() => play({ type: "next" })}
              onRestart={() => play({ type: "restart" }, { focusOwn: true })}
            />
          </div>
          <div className={styles.bar}>
            <p className={styles.barTitle}>
              <span className={styles.lesson}>{t.bar.lesson}</span>{" "}
              {t.bar.title}
            </p>
            <LessonButton
              kind="notes"
              count={0}
              unavailable
              describedBy={recordingNoteId}
            />
          </div>
          <section className={styles.chat} aria-label={t.a11y.chatPane}>
            <div className={styles.turns} ref={turnsRef}>
              <Conversation
                screen={screen}
                ownRef={ownRef}
                actions={{
                  save: () => doAct({ type: "save" }),
                  goOn: () => play({ type: "goOn" }, { focusOwn: true }),
                  showTab: (id) =>
                    setChosenTab({ visit, part: screen.part, tab: id }),
                }}
              />
            </div>
            <div className={styles.messageBox}>
              <MessageBox
                label={t.messageBox.placeholder}
                closed={t.messageBox.closed}
              />
            </div>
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
      {/* The part on screen, named once: said again whenever it changes. */}
      <div className={styles.about} aria-live="polite" aria-atomic="true">
        <Heading level={2} size="title">
          {part.name}
        </Heading>
        <Prose className={styles.caption}>
          <p>{part.caption}</p>
        </Prose>
      </div>
    </div>
  );
}

function top(element: Element): number {
  return element.getBoundingClientRect().top;
}
