"use client";

import { useActionState } from "react";
import { saveLine } from "@/app/notes/actions";
import { Button } from "@/components/ui/button";
import styles from "./student-line.module.css";

/**
 * The Student's own line on a Note: a field in the site's look
 * (docs/design-spec.md §6.9) and Save line beside what came of it. While a
 * line is being saved the button is busy, and a second press does nothing.
 */
export function StudentLine({ id, line }: { id: string; line: string }) {
  const [status, action, pending] = useActionState(saveLine.bind(null, id), "");
  return (
    <form action={action} className={styles.line}>
      <label htmlFor="student-line" className={styles.label}>
        Your line
      </label>
      <input
        className={styles.field}
        type="text"
        id="student-line"
        name="line"
        defaultValue={line}
      />
      <div className={styles.actions}>
        <Button
          type="submit"
          variant="secondary"
          busy={pending}
          onClick={(event) => {
            if (pending) event.preventDefault();
          }}
        >
          Save line
        </Button>
        <span role="status" className={styles.status}>
          {status}
        </span>
      </div>
    </form>
  );
}
