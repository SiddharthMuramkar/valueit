"use client";

import {
  type FormEvent,
  Fragment,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  type Exchange,
  longestMessage,
  type StudentDid,
} from "@/lesson-attempts/exchange";
import { writeFigure } from "@/lesson-plans/figures";
import { useTurns } from "./widget-pane";

type Props = {
  /** Where a Lesson turn is sent. */
  turnAddress: string;
  /** The conversation as saved. */
  saved: Exchange[];
  /** Whether the Chatbot has yet to open the idea the Student is on. */
  toOpen: boolean;
};

/** The conversation with the Chatbot, and the box the Student types in. */
export function ChatbotPane({ turnAddress, saved, toOpen }: Props) {
  const [conversation, setConversation] = useState(saved);
  /** What the Student did that the Chatbot is answering now. */
  const [answering, setAnswering] = useState<StudentDid>();
  const [failedAt, setFailedAt] = useState<StudentDid["kind"]>();
  const [draft, setDraft] = useState("");
  const askedToOpen = useRef(false);
  const messageBox = useId();
  const turns = useTurns();

  const take = useCallback(
    async (did: StudentDid) => {
      setFailedAt(undefined);
      setAnswering(did);
      turns.started(did);
      let ended: Exchange | undefined;
      try {
        const response = await fetch(turnAddress, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // The Chatbot sees what the Student has set on the Widget.
          body: JSON.stringify({ did, amounts: turns.amounts() }),
          redirect: "manual",
        });
        // The Student was sent elsewhere, or the conversation has moved on in
        // another tab: the page itself shows where things stand.
        if (response.type === "opaqueredirect" || response.status === 409) {
          window.location.reload();
          return;
        }
        if (!response.ok)
          throw new Error(`The turn ended in ${response.status}`);
        const exchange: Exchange = await response.json();
        setConversation((before) => [...before, exchange]);
        ended = exchange;
      } catch {
        // Nothing was saved, so the Student's words go back in the box.
        if (did.kind === "said") setDraft(did.words);
        setFailedAt(did.kind);
      }
      setAnswering(undefined);
      turns.ended(ended);
    },
    [turnAddress, turns],
  );

  // The Chatbot speaks first: opening the Lesson is a turn nobody types.
  useEffect(() => {
    if (!toOpen || askedToOpen.current) return;
    askedToOpen.current = true;
    void take({ kind: "opened" });
  }, [toOpen, take]);

  function send(event: FormEvent) {
    event.preventDefault();
    const words = draft.trim();
    if (!words || answering) return;
    setDraft("");
    void take({ kind: "said", words });
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    // Enter may be choosing a word in an input method, not sending. Safari
    // reports that only through the key code.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <>
      {/* Laid out bottom-up, so the newest words stay in view as more arrive. */}
      <div
        role="log"
        aria-label="Conversation"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a keyboard has to be able to scroll the conversation
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <div className="mb-auto flex max-w-[62ch] flex-col gap-5 py-4 text-lg leading-relaxed">
          {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
          <ol role="list" className="flex flex-col gap-5">
            {conversation.map(({ did, reply, amountsSet }, place) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a conversation only grows at its end
              <Fragment key={place}>
                {did.kind === "said" && <StudentWords words={did.words} />}
                <li className="whitespace-pre-wrap">
                  <span className="sr-only">Chatbot: </span>
                  {reply}
                </li>
                {amountsSet.map(({ widget, amount, label, to }) => (
                  <li
                    key={`${widget}/${amount}`}
                    className="text-base text-muted-foreground"
                  >
                    The Chatbot set {label} to {writeFigure(to)}.
                  </li>
                ))}
              </Fragment>
            ))}
            {answering?.kind === "said" && (
              <StudentWords words={answering.words} />
            )}
          </ol>
          {answering && (
            <p className="text-muted-foreground">The Chatbot is thinking…</p>
          )}
          {failedAt === "opened" && (
            <p role="alert">
              The Chatbot could not open the Lesson. Reload the page to try
              again.
            </p>
          )}
          {failedAt === "said" && (
            <p role="alert">
              The Chatbot could not answer. Your message is back in the box, to
              send again.
            </p>
          )}
        </div>
      </div>
      <form
        onSubmit={send}
        className="flex flex-col gap-2 border-t border-border px-8 py-4"
      >
        <label htmlFor={messageBox} className="text-sm text-muted-foreground">
          Ask the Chatbot
        </label>
        <div className="flex items-end gap-3">
          <textarea
            id={messageBox}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={sendOnEnter}
            rows={1}
            maxLength={longestMessage}
            className="field-sizing-content max-h-[6lh] min-h-10 w-full resize-none rounded-md border border-border bg-card px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
          <Button disabled={!!answering || !draft.trim()}>Send</Button>
        </div>
      </form>
    </>
  );
}

function StudentWords({ words }: { words: string }) {
  return (
    <li className="self-end rounded-xl bg-card px-4 py-2 whitespace-pre-wrap">
      <span className="sr-only">You: </span>
      {words}
    </li>
  );
}
