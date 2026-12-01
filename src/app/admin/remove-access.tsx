"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { admin } from "@/site/content/admin";
import { removePerson } from "./actions";
import styles from "./admin.module.css";

const { people } = admin;

/**
 * Remove, in a person's row of the admin page. It asks once, in place,
 * before it acts (docs/design-spec.md §9.9): pressed, the row asks "Remove
 * access?" with Remove and Keep, and only that second Remove sends anything.
 * Focus moves to Keep, the answer that changes nothing; Keep, or Escape,
 * puts the row back as it was, with focus on Remove again.
 *
 * Asking takes scripts. Until they run, Remove does nothing, and without
 * them it is not shown: removing at once, unasked, would break the rule.
 */
export function RemoveAccess() {
  const [asking, setAsking] = useState(false);
  const pressed = useRef(false);
  const remove = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const question = useId();
  const { pending } = useFormStatus();

  // Focus follows the owner's own presses, never the first drawing.
  useEffect(() => {
    if (pressed.current) (asking ? keep : remove).current?.focus();
  }, [asking]);

  function ask(now: boolean) {
    pressed.current = true;
    setAsking(now);
  }

  if (!asking) {
    return (
      <Button
        ref={remove}
        type="button"
        variant="secondary"
        size="compact"
        className={styles.remove}
        onClick={() => ask(true)}
      >
        {people.remove}
      </Button>
    );
  }

  // Once the answer is on its way, the row waits for it: Remove shows it is
  // busy, and neither answer can be pressed again.
  return (
    <fieldset
      aria-labelledby={question}
      className={styles.asking}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !pending) ask(false);
      }}
    >
      <span id={question} className={styles.question}>
        {people.removeAccess}
      </span>
      <span className={styles.answers}>
        <Button
          formAction={removePerson}
          variant="secondary"
          size="compact"
          busy={pending}
          onClick={(event) => {
            if (pending) event.preventDefault();
          }}
        >
          {people.remove}
        </Button>
        <Button
          ref={keep}
          type="button"
          variant="secondary"
          size="compact"
          aria-disabled={pending || undefined}
          onClick={() => {
            if (!pending) ask(false);
          }}
        >
          {people.keep}
        </Button>
      </span>
    </fieldset>
  );
}
