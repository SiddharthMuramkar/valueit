"use client";

import { type FormEvent, type KeyboardEvent, useId, useState } from "react";
import { LessonButton } from "./LessonButton";
import styles from "./MessageBox.module.css";
import { enterSends } from "./message-box";

/**
 * Where the Student writes to the Chatbot. Send is primary while there is
 * something to send, and unavailable while the box is empty or a reply is
 * being written. Enter sends; Shift and Enter make a new line. The box grows
 * to five lines, then scrolls. In a recording the box is closed, and the
 * sentence under it says why, to the field and to Send.
 */
export function MessageBox({
  label,
  closed,
  busy = false,
  onSend,
}: {
  /** The field's name, also shown in it while it is empty. */
  label: string;
  /** In a recording: the sentence saying why nothing can be typed. */
  closed?: string;
  /** A reply is being written. */
  busy?: boolean;
  onSend?: (words: string) => void;
}) {
  const whyId = useId();
  const [words, setWords] = useState("");
  const isClosed = closed !== undefined;
  const ready = !isClosed && !busy && words.trim() !== "";
  const why = isClosed ? whyId : undefined;

  function send() {
    if (!ready) return;
    onSend?.(words.trim());
    setWords("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Shift and Enter make a new line; a plain Enter never does, even when
    // there is nothing to send.
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    const press = {
      key: event.key,
      shiftKey: event.shiftKey,
      isComposing: event.nativeEvent.isComposing,
      keyCode: event.keyCode,
    };
    if (enterSends(press)) send();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send();
  }

  return (
    <form className={styles.messageBox} onSubmit={onSubmit}>
      <div className={styles.row}>
        <textarea
          className={styles.field}
          rows={1}
          disabled={isClosed}
          placeholder={label}
          aria-label={label}
          aria-describedby={why}
          value={words}
          onChange={(event) => setWords(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
        <LessonButton
          kind="send"
          type="submit"
          unavailable={!ready}
          busy={busy}
          describedBy={why}
        />
      </div>
      {isClosed ? (
        <p id={whyId} className={styles.closed}>
          {closed}
        </p>
      ) : null}
    </form>
  );
}
