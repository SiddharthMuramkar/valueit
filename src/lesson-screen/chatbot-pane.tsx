"use client";

import { useRouter } from "next/navigation";
import {
  type FormEvent,
  Fragment,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import {
  attemptHeader,
  type Exchange,
  longestMessage,
  mayGoOn,
  type StudentDid,
  type TurnAsked,
} from "@/lesson-attempts/exchange";
import { writeFigure } from "@/lesson-plans/figures";
import { useTurns } from "./widget-pane";

type Props = {
  archived: boolean;
  attemptNumber: number;
  /** Where a Lesson turn is sent. */
  turnAddress: string;
  /** The conversation as saved. */
  saved: Exchange[];
  /** Whether the Chatbot has yet to open the idea the Student is on. */
  toOpen: boolean;
  /** The idea the Student is on: Go on shows once they may move on from it. */
  idea: { number: number; testIntuition?: number };
  /** Where Go on is sent. */
  goOnAddress: string;
  /** The Plan's "What to keep", once the Student has reached it. */
  whatToKeep?: string[];
};

/**
 * The conversation with the Chatbot, the box the Student types in with I'm
 * stuck beside it, and Go on once the Student may move on.
 */
export function ChatbotPane({
  archived,
  attemptNumber,
  turnAddress,
  saved,
  toOpen,
  idea,
  goOnAddress,
  whatToKeep,
}: Props) {
  const [conversation, setConversation] = useState(saved);
  /** What the Student did that the Chatbot is answering now. */
  const [answering, setAnswering] = useState<TurnAsked>();
  const [failedAt, setFailedAt] = useState<TurnAsked["kind"]>();
  const [draft, setDraft] = useState("");
  const askedToOpen = useRef(false);
  const messageBox = useId();
  const turns = useTurns();

  const take = useCallback(
    async (did: TurnAsked) => {
      setFailedAt(undefined);
      setAnswering(did);
      turns.started(did);
      let ended: Exchange | undefined;
      try {
        const response = await fetch(turnAddress, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            [attemptHeader]: String(attemptNumber),
          },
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
    [turnAddress, turns, attemptNumber],
  );

  // A pick in the Widget pane is a turn like any other.
  useEffect(() => {
    turns.takeWith((did) => void take(did));
  }, [turns, take]);

  // The Chatbot speaks first: opening the Lesson is a turn nobody types.
  useEffect(() => {
    if (!toOpen || askedToOpen.current) return;
    askedToOpen.current = true;
    void take({ kind: "opened" });
  }, [toOpen, take]);

  const opened = conversation.some(
    (exchange) =>
      exchange.idea === idea.number && exchange.did.kind === "opened",
  );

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
                {did.kind !== "opened" && (
                  <StudentWords words={whatTheStudentDid(did)} />
                )}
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
          {whatToKeep && (
            <section
              aria-label="What to keep"
              className="rounded-xl border border-border bg-card px-6 py-5"
            >
              <ol className="flex list-decimal flex-col gap-2 pl-6">
                {whatToKeep.map((kept) => (
                  <li key={kept}>{kept}</li>
                ))}
              </ol>
            </section>
          )}
          {!whatToKeep && !answering && mayGoOn(idea, conversation) && (
            <GoOn address={goOnAddress} attemptNumber={attemptNumber} />
          )}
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
          {(failedAt === "picked" || failedAt === "stuck") && (
            <p role="alert">
              The Chatbot could not answer, and nothing was saved. Try again.
            </p>
          )}
        </div>
      </div>
      {!archived && (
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
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              disabled={!!answering || !opened}
              onClick={() => void take({ kind: "stuck" })}
            >
              I&rsquo;m stuck
            </Button>
          </div>
        </form>
      )}
    </>
  );
}

/** What the Student did, in their own words or as ValueIt puts it for them. */
function whatTheStudentDid(did: Exclude<StudentDid, { kind: "opened" }>) {
  switch (did.kind) {
    case "said":
      return did.words;
    case "picked":
      return `I pick ${did.answer}: ${did.text}`;
    case "stuck":
      return "I’m stuck.";
  }
}

/**
 * Go on: moves the Student to the next idea, which the Chatbot then opens, or
 * to "What to keep". The page then shows where things stand.
 */
function GoOn({
  address,
  attemptNumber,
}: {
  address: string;
  attemptNumber: number;
}) {
  const router = useRouter();
  const [going, startGoing] = useTransition();
  const [failed, setFailed] = useState(false);

  function goOn() {
    setFailed(false);
    startGoing(async () => {
      const response = await fetch(address, {
        headers: { [attemptHeader]: String(attemptNumber) },
        method: "POST",
        redirect: "manual",
      }).catch(() => undefined);
      if (!response) {
        setFailed(true);
        return;
      }
      // The Student was sent elsewhere.
      if (response.type === "opaqueredirect") {
        window.location.reload();
        return;
      }
      // Moved on, or refused because things moved on in another tab.
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={goOn} disabled={going}>
        Go on
      </Button>
      {failed && (
        <p role="alert">Go on did not reach ValueIt. Press it again.</p>
      )}
    </div>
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
