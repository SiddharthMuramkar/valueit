"use client";

import {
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
import { kinds } from "./kinds";
import { useLinked } from "./linked/context";
import { useArrival } from "./motion/useArrival";
import { useChatbotHand } from "./motion/useChatbotHand";
import { Ledger } from "./parts/Ledger";
import { vars } from "./parts/vars";
import { registry } from "./registry";
import { startingValues, startState, widgetReducer } from "./state";
import { formatControl, formatIn } from "./sums/format";
import { amountsOf, changedKeys, gripsOf, resolveLit } from "./sums/links";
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
  /** Say under the Widget that it is a sample set up for the page. */
  sample?: boolean;
  /** The level of the title's heading. */
  headingLevel?: 2 | 3 | 4;
  /** Show the title. Hidden, it still names the Widget to a screen reader. */
  showTitle?: boolean;
  /** When the Widget is built in front of the visitor. */
  arrival?: "never" | "in-view" | "now";
  /**
   * Hold the Widget at one phase of being built, whatever `arrival` says:
   * "plan" shows dashed outlines only, until the page moves it on.
   */
  build?: BuildPhase;
  /** Lie the stacks down at any width. They stand where there is room by default. */
  lay?: Lay;
  /** Called after each committed change. */
  onChange?: (values: Values, change: Change) => void;
  /** For placing the Widget in a page's layout. */
  className?: string;
};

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
  headingLevel = 3,
  showTitle = true,
  arrival = "never",
  build: heldBuild,
  lay = "stand",
  onChange,
  className,
}: WidgetProps) {
  const def = registry[id];
  const shown = controls
    ? controls.flatMap((key) => def.controls.filter((c) => c.key === key))
    : def.controls;
  const initial = startingValues(def.controls, start);
  const [state, dispatch] = useReducer(widgetReducer, initial, startState);
  const rootRef = useRef<HTMLElement>(null);
  const arrived = useArrival(rootRef, { when: arrival });
  const build = heldBuild ?? arrived;
  const linked = useLinked();
  const titleId = useId();

  const commit = useCallback(
    (key: string, value: number, by: MovedBy) => {
      const control = def.controls.find((each) => each.key === key);
      if (control) dispatch({ type: "set", control, value, by });
    },
    [def],
  );
  const hand = useChatbotHand(commit);

  useImperativeHandle(
    ref,
    () => ({
      set: (key, value, by) =>
        by === "chatbot" ? hand.move(key, value) : commit(key, value, by),
      point: (key) => dispatch({ type: "point", key }),
      highlight: (keys) => dispatch({ type: "highlight", keys }),
      reset: () => dispatch({ type: "reset", start: initial }),
    }),
    [commit, hand, initial],
  );

  const picture = def.model(state.values);
  const before = state.before ? def.model(state.before) : null;
  const changed = changedKeys(before, picture);
  const lit = resolveLit(def, state.values, [
    ...state.lit,
    ...(linked?.active ? [linked.active] : []),
  ]);
  const kind = kinds[def.kind] as unknown as KindModule;
  const Drawing = kind.Picture;
  const ledger = kind.ledger?.(picture);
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

  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });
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
  return (
    <figure
      ref={rootRef}
      className={className ? `${styles.widget} ${className}` : styles.widget}
      aria-labelledby={titleId}
      data-widget={id}
      data-kind={def.kind}
      data-build={build}
      data-lay={lay}
    >
      <Heading
        id={titleId}
        className={showTitle ? styles.title : styles.visuallyHidden}
      >
        {def.title}
      </Heading>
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
          scale={{ max: def.scaleMax, min: def.scaleMin }}
          unit={def.unit}
          lit={lit}
          changed={changed}
          grips={gripsOf(def, state.values, shown)}
          values={state.values}
          set={commit}
          lastBy={last?.by ?? null}
          build={build}
          lay={lay}
        />
      </div>
      {ledger ? (
        <Ledger groups={ledger} unit={def.unit} lit={lit} changed={changed} />
      ) : null}
      {handLine ? (
        <p className={styles.hand}>
          <HandIcon />
          {handLine}
        </p>
      ) : null}
      {shown.length > 0 ? (
        <div className={styles.controls} data-count={shown.length}>
          {shown.map((control) =>
            control.options ? (
              <SwitchControl
                key={control.key}
                control={control}
                value={state.values[control.key]}
                pointed={state.pointed === control.key}
                onInput={(value) => commit(control.key, value, "student")}
              />
            ) : (
              <RangeControl
                key={control.key}
                control={control}
                value={state.values[control.key]}
                pointed={state.pointed === control.key}
                onInput={(value) => commit(control.key, value, "student")}
              />
            ),
          )}
        </div>
      ) : null}
      {sample ? <p className={styles.sample}>{words.sampleLabel}</p> : null}
      <p className={styles.visuallyHidden} aria-live="polite">
        {heard}
      </p>
    </figure>
  );
}

type ControlProps = {
  control: ControlDef;
  value: number;
  pointed: boolean;
  onInput: (value: number) => void;
};

function RangeControl({ control, value, pointed, onInput }: ControlProps) {
  const inputId = useId();
  const text = formatControl(control, value);
  return (
    <div
      className={styles.control}
      data-control={control.key}
      data-pointed={pointed || undefined}
    >
      <label className={styles.controlLabel} htmlFor={inputId}>
        {control.label}
      </label>
      <output className={styles.output} htmlFor={inputId}>
        {text}
      </output>
      <input
        id={inputId}
        className={styles.range}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onInput(Number(event.currentTarget.value))}
        style={vars({
          "--p": (value - control.min) / (control.max - control.min),
        })}
      />
      {pointed ? (
        <p className={styles.pointing}>{words.chatbotPointing}</p>
      ) : null}
    </div>
  );
}

function SwitchControl({ control, value, pointed, onInput }: ControlProps) {
  const name = useId();
  return (
    <fieldset
      className={styles.switch}
      data-control={control.key}
      data-pointed={pointed || undefined}
    >
      <legend className={styles.controlLabel}>{control.label}</legend>
      <div className={styles.options}>
        {(control.options ?? []).map((option, index) => (
          <label key={option} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={index}
              checked={value === index}
              onChange={() => onInput(index)}
            />
            {option}
          </label>
        ))}
      </div>
      {pointed ? (
        <p className={styles.pointing}>{words.chatbotPointing}</p>
      ) : null}
    </fieldset>
  );
}

function HandIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 3v4.5A2.5 2.5 0 0 0 5.5 10H13M10 7l3 3-3 3" />
    </svg>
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
