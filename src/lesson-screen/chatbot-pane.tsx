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
  type Citation,
  type Exchange,
  hasOpened,
  longestMessage,
  mayGoOn,
  type TryAgain,
  type TurnAsked,
  whatTheStudentDid,
} from "@/lesson-attempts/exchange";
import { writeFigure } from "@/lesson-plans/figures";
import { SaveNote } from "@/notes/save-note";
import type { AmountsOnScreen } from "@/widgets/amounts";
import { LinkedWords } from "@/widgets/linked-highlighting";
import { ThinkingMark } from "./thinking-mark";
import { useTurns } from "./widget-pane";

type Props = {
  attemptId: string;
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
  attemptId,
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
  /** What the Student did that came to nothing, and can be tried again. */
  const [failed, setFailed] = useState<{
    did: TurnAsked;
    because: TryAgain;
  }>();
  const [draft, setDraft] = useState("");
  const askedToOpen = useRef(false);
  const messageBox = useId();
  const turns = useTurns();

  const take = useCallback(
    async (did: TurnAsked) => {
      setFailed(undefined);
      setAnswering(did);
      const amounts = turns.amounts();
      const activeWidget = turns.activeWidget();
      await turns.started(did);
      const outcome = await sendTurn(
        turnAddress,
        did,
        amounts,
        attemptNumber,
        activeWidget,
      );
      // The Student was sent elsewhere, or the conversation has moved on in
      // another tab: the page itself shows where things stand.
      if (outcome === "moved on") {
        await turns.ended();
        window.location.reload();
        return;
      }
      if ("tryAgain" in outcome) {
        setFailed({ did, because: outcome.tryAgain });
        turns.ended();
      } else {
        setConversation((before) => [...before, outcome]);
        const pendingSaves = turns.ended(outcome);
        if (outcome.planChanged) {
          await pendingSaves;
          window.location.reload();
          return;
        }
      }
      setAnswering(undefined);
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

  const opened = hasOpened(idea.number, conversation);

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
            {conversation.map(
              ({ place, did, ended, reply, citations, amountsSet }) => (
                <Fragment key={place}>
                  {did.kind !== "opened" && (
                    <StudentWords words={whatTheStudentDid(did)} />
                  )}
                  {/* The Chatbot's words are said, so they are set in the serif. */}
                  {ended === "declined" ? (
                    <li className="border-l-2 border-muted-foreground pl-4 font-serif text-prose font-prose whitespace-pre-wrap text-muted-foreground">
                      <span className="sr-only">Chatbot: </span>
                      {did.correctionBeforeRefusal && (
                        <p>{did.correctionBeforeRefusal}</p>
                      )}
                      <strong className="font-prose-strong text-foreground">
                        Declined.
                      </strong>{" "}
                      {reply}
                    </li>
                  ) : (
                    <li className="font-serif text-prose font-prose whitespace-pre-wrap">
                      <span className="sr-only">Chatbot: </span>
                      <WithSources reply={reply} citations={citations} />
                      <SaveNote
                        attemptId={attemptId}
                        source={{ kind: "Chatbot answer", place }}
                      />
                    </li>
                  )}
                  {amountsSet.map(({ widget, amount, label, to }) => (
                    <li
                      key={`${widget}/${amount}`}
                      className="text-base text-muted-foreground"
                    >
                      The Chatbot set {label} to {writeFigure(to)}.
                    </li>
                  ))}
                </Fragment>
              ),
            )}
            {answering?.kind === "said" && (
              <StudentWords words={answering.words} />
            )}
            {failed?.did.kind === "said" && (
              <StudentWords words={failed.did.words} />
            )}
          </ol>
          {whatToKeep && (
            <section
              aria-label="What to keep"
              className="rounded-xl border border-border bg-card px-6 py-5"
            >
              <ol className="flex list-decimal flex-col gap-2 pl-6 font-serif font-prose">
                {whatToKeep.map((kept) => (
                  <li key={kept}>{kept}</li>
                ))}
              </ol>
              <SaveNote
                attemptId={attemptId}
                source={{ kind: "What to keep" }}
              />
            </section>
          )}
          {!whatToKeep && !answering && mayGoOn(idea, conversation) && (
            <GoOn address={goOnAddress} attemptNumber={attemptNumber} />
          )}
          {answering && <Thinking />}
          {failed && (
            <div role="alert" className="flex flex-col items-start gap-3">
              <p>{tryAgainWording[failed.because]}</p>
              <Button variant="outline" onClick={() => void take(failed.did)}>
                Try again
              </Button>
            </div>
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
              className="field-sizing-content max-h-[6lh] min-h-10 w-full resize-none rounded-md border border-edge bg-card px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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

/** The Chatbot's thinking mark, with how long it has been thinking. */
function Thinking() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const since = Date.now();
    const tick = setInterval(
      () => setSeconds(Math.floor((Date.now() - since) / 1000)),
      250,
    );
    return () => clearInterval(tick);
  }, []);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  // One row: the mark, the sentence in quiet ink, and the time it has taken,
  // in ink and in figures that hold still as they count.
  return (
    <p className="flex items-center gap-3 text-ui text-muted-foreground">
      <ThinkingMark />
      <span>
        The Chatbot is thinking…{" "}
        <time
          dateTime={`PT${seconds}S`}
          className="font-strong text-foreground tabular-nums"
        >
          {clock}
        </time>
      </span>
    </p>
  );
}

/** Nothing was saved, so trying again carries on from the last saved turn. */
const didNotComeThrough =
  "The Chatbot’s reply did not come through, so nothing was saved.";

/** What the Student is told when a turn comes to nothing. */
const tryAgainWording: Record<TryAgain, string> = {
  failed: didNotComeThrough,
  "cut short": didNotComeThrough,
  empty: didNotComeThrough,
  stopped:
    "The Chatbot cannot answer right now. This is not your fault, and your Lesson is saved as you left it. Try again later. If it keeps happening, tell the owner.",
};

/**
 * Sends one Lesson turn and says how it came out: the exchange that was
 * saved, Try again, or "moved on" when the page is no longer where things
 * stand.
 */
async function sendTurn(
  turnAddress: string,
  did: TurnAsked,
  amounts: AmountsOnScreen,
  attemptNumber: number,
  activeWidget?: string,
): Promise<Exchange | { tryAgain: TryAgain } | "moved on"> {
  try {
    const response = await fetch(turnAddress, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [attemptHeader]: String(attemptNumber),
      },
      // The Chatbot sees what the Student has set on the Widget.
      body: JSON.stringify({ did, amounts, activeWidget }),
      redirect: "manual",
    });
    if (response.type === "opaqueredirect" || response.status === 409) {
      return "moved on";
    }
    // A turn that came to nothing says why, with 503.
    if (response.ok || response.status === 503) return await response.json();
  } catch {
    // The connection failed, or the answer was not the turn's own.
  }
  return { tryAgain: "failed" };
}

/**
 * The Chatbot's words, with a link to each web page they cite in place of the
 * citation, beside the claim it supports.
 */
export function WithSources({
  reply,
  citations,
}: {
  reply: string;
  citations: Citation[];
}) {
  let shown = 0;
  return (
    <>
      {citations.map(({ start, end, title, address }) => {
        const before = reply.slice(shown, start);
        shown = Math.max(shown, end);
        return (
          <Fragment key={`${start}-${end}-${address}`}>
            <LinkedWords words={before} />
            {/* A source is a control among the Chatbot's words, so it stays in Inter. */}
            <a
              href={address}
              target="_blank"
              rel="noreferrer"
              className="mx-0.5 inline-block rounded-full border border-border px-2 align-baseline font-sans text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {title || new URL(address).hostname}
            </a>
          </Fragment>
        );
      })}
      <LinkedWords words={reply.slice(shown)} />
    </>
  );
}

/** The Student's own words, in Inter, on the sunken surface Ledger gives them. */
function StudentWords({ words }: { words: string }) {
  return (
    <li className="self-end rounded-xl bg-sunken px-4 py-2 whitespace-pre-wrap">
      <span className="sr-only">You: </span>
      {words}
    </li>
  );
}
