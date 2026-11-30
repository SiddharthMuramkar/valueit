"use client";

import {
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { ResultSentence } from "@/site/ui/ResultSentence";
import { kinds } from "./kinds";
import { useLinked } from "./linked/context";
import { echoOf } from "./linked/pointing";
import { usePointing } from "./linked/usePointing";
import { useArrival } from "./motion/useArrival";
import { useChatbotHand } from "./motion/useChatbotHand";
import { Ledger } from "./parts/Ledger";
import { vars } from "./parts/vars";
import { registry } from "./registry";
import { HandIcon } from "./shell/icons";
import { RangeControl } from "./shell/RangeControl";
import shell from "./shell/Shell.module.css";
import { SwitchControl } from "./shell/SwitchControl";
import { splitLabel } from "./shell/text";
import { startingValues, startState, widgetReducer } from "./state";
import { formatControl, formatIn } from "./sums/format";
import {
  amountsOf,
  changedKeys,
  gripsOf,
  linksOf,
  resolveLit,
} from "./sums/links";
import type {
  BuildPhase,
  Change,
  ControlDef,
  KindModule,
  Lay,
  MovedBy,
  Picture,
  Values,
  WidgetDef,
  WidgetHandle,
  WidgetId,
} from "./types";
import styles from "./Widget.module.css";
import { words } from "./words";

export type WidgetProps = {
  id: WidgetId;
  /** Receives a WidgetHandle: set, point, highlight, reset. */
  ref?: Ref<WidgetHandle>;
  /** The controls to show, in this order; the rest keep their values out of sight. All by default. */
  controls?: readonly string[];
  /** Starting values for some controls, snapped onto them. The Plan's by default. */
  start?: Readonly<Record<string, number>>;
  /** Say in the Widget's head that it is a sample set up for the page, with Reset beside it. */
  sample?: boolean;
  /**
   * How much of the sample label to print. "short" prints only its first
   * part ("Sample."), with the same mark; a screen reader still hears the
   * whole sentence. "full" by default.
   */
  sampleNote?: "full" | "short";
  /** Offer Reset beside the sample label. On whenever `sample` is. */
  reset?: boolean;
  /** The level of the title's heading. */
  headingLevel?: 2 | 3 | 4;
  /** Show the title. Hidden, it still names the Widget to a screen reader. */
  showTitle?: boolean;
  /**
   * When the Widget is built in front of the visitor: "now" lands its
   * blocks as the page first paints (CSS only, the totals already there);
   * "in-view" builds it, plan first, the first time it scrolls into view.
   */
  arrival?: "never" | "in-view" | "now";
  /**
   * Hold the Widget at one phase of being built, whatever `arrival` says:
   * "plan" shows dashed outlines only, until the page moves it on.
   */
  build?: BuildPhase;
  /** Lie the stacks down at any width. They stand where there is room by default. */
  lay?: Lay;
  /** Called after each committed change, and for each control Reset moves. */
  onChange?: (values: Values, change: Change) => void;
  /**
   * The line that answers: what the last move did, in the page's words, with
   * the visitor's changed amounts in <strong>. Given, it is the Widget's last
   * row, a status region a screen reader hears each time it changes. Left
   * out, the Widget keeps no place for it.
   */
  answer?: ReactNode;
  /** The lines the answer keeps free, so the page never jumps. 2 by default. */
  answerLines?: number;
  /**
   * Say each change in the Widget's own live region. Off where the page
   * already says the result in a live region of its own, the answer
   * included: on by default only when the Widget has no answer.
   */
  announce?: boolean;
  /** For placing the Widget in a page's layout. */
  className?: string;
  /**
   * Put the controls right under the picture, above the ledger, where a
   * first screen asks the visitor to move one. Below the ledger by default.
   */
  controlsFirst?: boolean;
};

/** Blocks in the tallest stack: how long the blocks take to land. */
function blocksOf(picture: Picture): number {
  const tallest =
    picture.kind === "stacks"
      ? Math.max(1, ...picture.stacks.map((stack) => stack.amounts.length))
      : amountsOf(picture).length;
  return Math.min(tallest, 12);
}

/**
 * One scale fixed from what the controls on show can reach (kit-spec rule
 * 3): every corner of their ranges, the rest at their start. Only stacks
 * draw on it; the other kinds keep the scale their def gives.
 */
function reachOf(
  def: WidgetDef,
  shown: readonly ControlDef[],
  start: Values,
): { max: number; min: number } {
  const whole = { max: def.scaleMax, min: def.scaleMin };
  if (def.kind !== "stacks") return whole;
  let corners: Values[] = [start];
  for (const control of shown) {
    corners = corners.flatMap((values) => [
      { ...values, [control.key]: control.min },
      { ...values, [control.key]: control.max },
    ]);
  }
  let max = 0;
  let min = 0;
  for (const values of corners) {
    const picture = def.model(values);
    if (picture.kind !== "stacks") return whole;
    for (const stack of picture.stacks) {
      let top = 0;
      let sunk = 0;
      for (const { value } of stack.amounts) {
        top += value;
        if (value < 0) sunk += value;
      }
      max = Math.max(max, top);
      min = Math.min(min, sunk);
    }
  }
  return max > 0 ? { max, min } : whole;
}

/**
 * A sample Widget, drawn from the registry by id. It renders whole on the
 * server at its starting values, in a box of fixed proportions, so nothing
 * shifts when it hydrates; then every control moves it in the browser.
 */
export function Widget({
  id,
  ref,
  controls,
  start,
  sample = false,
  sampleNote = "full",
  reset: offerReset = sample,
  headingLevel = 3,
  showTitle = true,
  arrival = "never",
  build: heldBuild,
  lay = "stand",
  onChange,
  answer,
  answerLines = 2,
  announce: announceAsked,
  className,
  controlsFirst = false,
}: WidgetProps) {
  const answers = answer !== undefined && answer !== null;
  const announceChanges = announceAsked ?? !answers;
  const def = registry[id];
  const shown = controls
    ? controls.flatMap((key) => def.controls.filter((c) => c.key === key))
    : def.controls;
  const initial = startingValues(def.controls, start);
  const scale = controls
    ? reachOf(def, shown, initial)
    : { max: def.scaleMax, min: def.scaleMin };
  const [state, dispatch] = useReducer(widgetReducer, initial, startState);
  const rootRef = useRef<HTMLElement>(null);
  const picture = def.model(state.values);
  const kind = kinds[def.kind] as unknown as KindModule;
  const ledger = kind.ledger?.(picture);
  const blocks = blocksOf(picture);
  const arrived = useArrival(rootRef, {
    when: arrival,
    blocks,
    rows: ledger?.reduce((n, group) => n + group.rows.length, 0) ?? 0,
  });
  const build = heldBuild ?? arrived;
  const linked = useLinked();
  const studentPointsAt = usePointing(rootRef);
  const titleId = useId();

  const commit = useCallback(
    (key: string, value: number, by: MovedBy) => {
      const control = def.controls.find((each) => each.key === key);
      if (control) dispatch({ type: "set", control, value, by });
    },
    [def],
  );
  const hand = useChatbotHand(commit);

  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });

  const valuesRef = useRef(state.values);
  useLayoutEffect(() => {
    valuesRef.current = state.values;
  });
  const resetAll = useCallback(() => {
    const before = valuesRef.current;
    hand.release();
    dispatch({ type: "reset", start: initial });
    for (const control of def.controls) {
      const value = initial[control.key];
      if (before[control.key] !== value) {
        onChangeRef.current?.(initial, {
          key: control.key,
          value,
          by: "student",
        });
      }
    }
  }, [def, hand, initial]);

  useImperativeHandle(
    ref,
    () => ({
      set: (key, value, by) =>
        by === "chatbot" ? hand.move(key, value) : commit(key, value, by),
      point: (key) => dispatch({ type: "point", key }),
      highlight: (keys) => dispatch({ type: "highlight", keys }),
      reset: resetAll,
    }),
    [commit, hand, resetAll],
  );

  // The Student touching the Widget takes it back from the Chatbot's hand.
  const { holding, release } = hand;
  useEffect(() => {
    const root = rootRef.current;
    if (!root || holding === null) return;
    root.addEventListener("pointerdown", release, true);
    root.addEventListener("keydown", release, true);
    return () => {
      root.removeEventListener("pointerdown", release, true);
      root.removeEventListener("keydown", release, true);
    };
  }, [holding, release]);

  const before = state.before ? def.model(state.before) : null;
  const changed = changedKeys(before, picture);
  const lit = resolveLit(def, state.values, [
    ...state.lit,
    ...(linked?.active ? [linked.active] : []),
  ]);
  // What the Student points at lights the rest of it: a block its row,
  // control and words, a row its block and control, a control its blocks and
  // rows. (`state.pointed` is the Chatbot's pointing, which marks a control.)
  const echo = echoOf(def, state.values, studentPointsAt);
  const blocksLit =
    echo.blocks.size > 0 ? new Set([...lit, ...echo.blocks]) : lit;
  const rowsLit = echo.rows.size > 0 ? new Set([...lit, ...echo.rows]) : lit;
  const Drawing = kind.Picture;
  // A control lights with the blocks it moves, so a Term rings all three.
  const controlLinks = lit.size > 0 ? linksOf(def, state.values) : null;
  const controlLit = (key: string) =>
    echo.controls.has(key) ||
    (controlLinks?.[key] ?? []).some((link) => lit.has(link.key));

  // The words for a pointed block light too, wherever they are in the scope.
  const echoWords = linked?.echo;
  const wordKeys = [...echo.words].sort().join("\n");
  useEffect(() => {
    if (!echoWords || wordKeys === "") return;
    echoWords(new Set(wordKeys.split("\n")));
    return () => echoWords(null);
  }, [echoWords, wordKeys]);
  const last = state.last;
  const lastControl = last
    ? def.controls.find((control) => control.key === last.key)
    : undefined;
  const handLine =
    last?.by === "chatbot" && lastControl
      ? words.chatbotSet(
          lastControl.phrase,
          formatControl(lastControl, last.value),
        )
      : null;

  useEffect(() => {
    if (last) onChangeRef.current?.(state.values, last);
  }, [last, state.values]);

  const announcement = last
    ? announce(def, kind, picture, changed, handLine)
    : "";
  const [heard, setHeard] = useState("");
  useEffect(() => {
    if (!announcement) return;
    // Once the hand rests: a held slider commits many times a second.
    const timer = setTimeout(() => setHeard(announcement), 700);
    return () => clearTimeout(timer);
  }, [announcement]);

  const Heading = `h${headingLevel}` as const;
  const [sampleFirst, sampleRest] = splitLabel(words.sampleLabel);
  const hasHead = showTitle || sample;
  const title = (
    <Heading
      id={titleId}
      className={showTitle ? styles.title : styles.visuallyHidden}
    >
      {def.title}
    </Heading>
  );
  const controlRow =
    shown.length > 0 ? (
      <div
        className={`${styles.controls} ${shell.controls}`}
        data-count={shown.length}
      >
        {shown.map((control) => {
          const Control = control.options ? SwitchControl : RangeControl;
          return (
            <Control
              key={control.key}
              control={control}
              value={state.values[control.key]}
              by={last?.key === control.key ? last.by : null}
              pointed={state.pointed === control.key}
              held={hand.holding === control.key}
              lit={controlLit(control.key)}
              onInput={(value) => commit(control.key, value, "student")}
            />
          );
        })}
      </div>
    ) : null;
  return (
    <figure
      ref={rootRef}
      className={className ? `${styles.widget} ${className}` : styles.widget}
      aria-labelledby={titleId}
      data-widget={id}
      data-kind={def.kind}
      data-build={build}
      data-arrive={arrival === "now" ? "now" : undefined}
      data-lay={lay}
      data-head={hasHead || undefined}
      style={vars({ "--build-n": blocks })}
    >
      {hasHead ? (
        <div className={styles.head}>
          {title}
          {sample ? (
            <p className={shell.sample}>
              <b>{sampleFirst}</b>{" "}
              {sampleNote === "short" ? (
                <span className={styles.visuallyHidden}>{sampleRest}</span>
              ) : (
                <span className={shell.sampleRest}>{sampleRest}</span>
              )}
            </p>
          ) : null}
        </div>
      ) : (
        title
      )}
      <div
        className={styles.box}
        style={vars({
          "--aspect-wide": def.aspect.wide,
          ...(def.aspect.narrow
            ? { "--aspect-narrow": def.aspect.narrow }
            : {}),
        })}
      >
        <Drawing
          id={id}
          picture={picture}
          scale={scale}
          unit={def.unit}
          lit={blocksLit}
          changed={changed}
          grips={gripsOf(def, state.values, shown)}
          values={state.values}
          set={commit}
          lastBy={last?.by ?? null}
          build={build}
          lay={lay}
        />
      </div>
      {controlsFirst ? controlRow : null}
      {announceChanges ? (
        <p
          className={styles.visuallyHidden}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {heard}
        </p>
      ) : null}
      {ledger && ledger.length > 0 ? (
        <Ledger
          groups={ledger}
          unit={def.unit}
          lit={rowsLit}
          changed={changed}
          lastBy={last?.by ?? null}
        />
      ) : null}
      {handLine ? (
        <p className={shell.hand}>
          <HandIcon />
          {handLine}
        </p>
      ) : null}
      {controlsFirst ? null : controlRow}
      {sample && offerReset ? (
        <button
          type="button"
          className={`${shell.reset} ${styles.reset}`}
          onClick={resetAll}
        >
          {words.shell.reset}
        </button>
      ) : null}
      {sample && sampleNote === "full" ? (
        <p className={shell.sampleFoot} aria-hidden="true">
          {sampleRest}
        </p>
      ) : null}
      {answers ? (
        <div className={shell.answer}>
          <span className={shell.answerMark} aria-hidden="true">
            ↳
          </span>
          <ResultSentence lines={answerLines} className={shell.answerWords}>
            {answer}
          </ResultSentence>
        </div>
      ) : null}
    </figure>
  );
}

/** What changed and the headline figures, each said once. */
function announce(
  def: WidgetDef,
  kind: KindModule,
  picture: Picture,
  changed: ReadonlySet<string>,
  handLine: string | null,
): string {
  const said = new Set<string>();
  const parts: string[] = handLine ? [handLine.replace(/\.$/, "")] : [];
  const say = (name: string, value: number) => {
    if (said.has(name)) return;
    said.add(name);
    parts.push(words.figure(name, formatIn(def.unit, value)));
  };
  for (const amount of amountsOf(picture)
    .filter((each) => changed.has(each.key))
    .slice(0, 4)) {
    say(amount.name, amount.value);
  }
  for (const headline of kind.headlines(picture)) {
    say(headline.name, headline.value);
  }
  return words.announcement(parts);
}
