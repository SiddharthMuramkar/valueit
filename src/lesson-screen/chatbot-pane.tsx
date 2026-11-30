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
  type Citation,
  type Exchange,
  longestMessage,
  type StudentDid,
  type TryAgain,
} from "@/lesson-attempts/exchange";
import { writeFigure } from "@/lesson-plans/figures";
import type { AmountsOnScreen } from "@/widgets/amounts";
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
  /** What the Student did that came to nothing, and can be tried again. */
  const [failed, setFailed] = useState<{
    did: StudentDid;
    because: TryAgain;
  }>();
  const [draft, setDraft] = useState("");
  const askedToOpen = useRef(false);
  const messageBox = useId();
  const turns = useTurns();

  const take = useCallback(
    async (did: StudentDid) => {
      setFailed(undefined);
      setAnswering(did);
      turns.started(did);
      const outcome = await sendTurn(turnAddress, did, turns.amounts());
      // The Student was sent elsewhere, or the conversation has moved on in
      // another tab: the page itself shows where things stand.
      if (outcome === "moved on") {
        window.location.reload();
        return;
      }
      if ("tryAgain" in outcome) setFailed({ did, because: outcome.tryAgain });
      else setConversation((before) => [...before, outcome]);
      setAnswering(undefined);
      turns.ended("tryAgain" in outcome ? undefined : outcome);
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
            {conversation.map(
              ({ did, ended, reply, citations, amountsSet }, place) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a conversation only grows at its end
                <Fragment key={place}>
                  {did.kind === "said" && <StudentWords words={did.words} />}
                  {ended === "declined" ? (
                    <li className="border-l-2 border-muted-foreground pl-4 whitespace-pre-wrap text-muted-foreground">
                      <span className="sr-only">Chatbot: </span>
                      <strong className="font-semibold text-foreground">
                        Declined.
                      </strong>{" "}
                      {reply}
                    </li>
                  ) : (
                    <li className="whitespace-pre-wrap">
                      <span className="sr-only">Chatbot: </span>
                      <WithSources reply={reply} citations={citations} />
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

  return (
    <p className="text-muted-foreground">
      The Chatbot is thinking…{" "}
      <time dateTime={`PT${seconds}S`} className="tabular-nums">
        {clock}
      </time>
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
  did: StudentDid,
  amounts: AmountsOnScreen,
): Promise<Exchange | { tryAgain: TryAgain } | "moved on"> {
  try {
    const response = await fetch(turnAddress, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // The Chatbot sees what the Student has set on the Widget.
      body: JSON.stringify({ did, amounts }),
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
function WithSources({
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
            {before}
            <a
              href={address}
              target="_blank"
              rel="noreferrer"
              className="mx-0.5 inline-block rounded-full border border-border px-2 align-baseline text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {title || new URL(address).hostname}
            </a>
          </Fragment>
        );
      })}
      {reply.slice(shown)}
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
