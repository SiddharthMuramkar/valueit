"use client";

import { useId } from "react";
import { words } from "../words";
import type { ControlProps } from "./RangeControl";
import styles from "./Shell.module.css";

/** A two-way switch: a radio group of two choices, each 44 px to press. */
export function SwitchControl({
  control,
  value,
  pointed,
  held,
  lit = false,
  onInput,
}: ControlProps) {
  const name = useId();
  return (
    <fieldset
      className={styles.switch}
      data-control={control.key}
      data-pointed={pointed || undefined}
      data-hand={held || undefined}
      data-lit={lit || undefined}
    >
      <legend className={styles.label}>{control.label}</legend>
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
