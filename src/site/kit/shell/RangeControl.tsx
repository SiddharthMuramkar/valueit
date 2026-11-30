"use client";

import { useId, useState } from "react";
import { useCount } from "../motion/useCount";
import { vars } from "../parts/vars";
import { formatControl } from "../sums/format";
import { snap } from "../sums/snap";
import type { ControlDef, MovedBy } from "../types";
import { words } from "../words";
import { StepIcon } from "./icons";
import styles from "./Shell.module.css";
import { fill, readTyped } from "./text";

/** The most steps a range marks under its groove; past it, ticks blur together. */
const mostSteps = 20;

export type ControlProps = {
  control: ControlDef;
  value: number;
  /** Who moved this control last, or null: the Chatbot's moves travel. */
  by: MovedBy | null;
  /** The Chatbot points at this control. */
  pointed: boolean;
  /** The Chatbot's hand is on this control right now. */
  held: boolean;
  /** A Term or the Chatbot lights a block this control moves. */
  lit?: boolean;
  onInput: (value: number) => void;
};

/**
 * One movable amount: its label with the swatch of what it moves, the
 * amount as a field to type in, and a native range between − and +, filled
 * in the colour of the series it moves. The range is the keyboard and
 * single-pointer way to the amount; the field snaps and clamps what is typed
 * when it is committed (Enter or leaving it); the steppers move one step and
 * stay focusable at the ends.
 */
export function RangeControl({
  control,
  value,
  by,
  pointed,
  held,
  lit = false,
  onInput,
}: ControlProps) {
  const rangeId = useId();
  const labelId = useId();
  const hintId = useId();
  const [shown, setShown] = useState(value);
  const [draft, setDraft] = useState<string | null>(null);
  useCount(value, by, (n, done) => setShown(done ? value : n));

  const { min, max, step } = control;
  const steps = Math.round((max - min) / step);
  // Each place the amount can stop, as a fraction of the groove: marked
  // when there are few enough to tell apart, so the steps show before a try.
  const places =
    steps > 0 && steps <= mostSteps
      ? Array.from({ length: steps + 1 }, (_, index) => index / steps)
      : [];
  const text = formatControl(control, value);
  const field = draft ?? formatControl(control, Math.round(shown));
  const stepText = formatControl(control, step);
  const commitDraft = () => {
    if (draft === null) return;
    const typed = readTyped(draft);
    setDraft(null);
    if (typed !== null) onInput(snap(typed, control));
  };
  const nudge = (by: number) => {
    const next = snap(value + by, control);
    if (next !== value) onInput(next);
  };

  return (
    <div
      className={styles.control}
      data-control={control.key}
      data-series={control.series}
      data-pointed={pointed || undefined}
      data-hand={held || undefined}
      data-lit={lit || undefined}
    >
      <label id={labelId} className={styles.label} htmlFor={rangeId}>
        <span className={styles.swatch} aria-hidden="true" />
        {control.label}
      </label>
      <span className={styles.field}>
        <input
          className={styles.number}
          type="text"
          inputMode="decimal"
          size={1}
          autoComplete="off"
          spellCheck={false}
          aria-labelledby={labelId}
          aria-describedby={hintId}
          value={field}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitDraft();
            if (event.key === "Escape" && draft !== null) {
              event.preventDefault();
              setDraft(null);
            }
          }}
        />
        <span className={styles.sizer} aria-hidden="true">
          {field}
        </span>
      </span>
      <div className={styles.track}>
        <Stepper
          up={false}
          control={control}
          stepText={stepText}
          stuck={value <= min}
          onPress={() => nudge(-step)}
        />
        <span className={styles.rail}>
          {places.length > 0 ? (
            <span className={styles.notches} aria-hidden="true">
              {places.map((at) => (
                <span
                  key={at}
                  className={styles.notch}
                  style={vars({ "--at": at })}
                />
              ))}
            </span>
          ) : null}
          <input
            id={rangeId}
            className={styles.range}
            type="range"
            min={min}
            max={max}
            step={step}
            value={shown}
            aria-valuetext={text}
            aria-describedby={hintId}
            onChange={(event) => onInput(Number(event.currentTarget.value))}
            style={vars({ "--p": (shown - min) / (max - min) })}
          />
        </span>
        <Stepper
          up={true}
          control={control}
          stepText={stepText}
          stuck={value >= max}
          onPress={() => nudge(step)}
        />
      </div>
      <span id={hintId} className={styles.hidden}>
        {fill(words.shell.range, {
          min: formatControl(control, min),
          max: formatControl(control, max),
          step: stepText,
        })}
      </span>
      {pointed ? (
        <p className={styles.pointing}>{words.chatbotPointing}</p>
      ) : null}
    </div>
  );
}

function Stepper({
  up,
  control,
  stepText,
  stuck,
  onPress,
}: {
  up: boolean;
  control: ControlDef;
  stepText: string;
  /** At the end of the range: still focusable, pressing does nothing. */
  stuck: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.stepper}
      aria-label={fill(up ? words.shell.stepUp : words.shell.stepDown, {
        control: control.label,
        step: stepText,
      })}
      aria-disabled={stuck || undefined}
      onClick={stuck ? undefined : onPress}
    >
      <StepIcon up={up} />
    </button>
  );
}
