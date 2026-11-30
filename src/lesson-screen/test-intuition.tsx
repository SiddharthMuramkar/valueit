"use client";

import { useId, useState } from "react";
import { type Picked, picksOn } from "@/lesson-attempts/exchange";
import { cn } from "@/lib/utils";
import { usePaneTurns } from "./widget-pane";

type Props = {
  versionId: string;
  /** The Test intuition's number in the Plan. */
  number: number;
  /** The Plan's question, word for word. */
  question: string;
  /**
   * Its four answers, word for word, in the Plan's order. Which one is right
   * stays on the server until it is picked.
   */
  answers: { letter: string; text: string }[];
  /** The picks saved on it, each marked right or wrong by code. */
  picked: Picked[];
  /** Whether the Chatbot has opened the idea: the Test intuition follows. */
  opened: boolean;
};

/**
 * The idea's Test intuition, inside the Widget pane: the Plan's question and
 * its four answers, shown by code. Each pick is a turn, which code marks right
 * or wrong and the Chatbot explains. A wrong pick can be followed by another,
 * as many as it takes.
 */
export function TestIntuition({
  versionId,
  number,
  question,
  answers,
  picked,
  opened,
}: Props) {
  const { answering, endedHere, ask } = usePaneTurns();
  const choices = useId();
  const [expanded, setExpanded] = useState(false);
  const picks = [
    ...picked,
    ...picksOn(
      number,
      endedHere.map((did) => ({ did })),
    ),
  ];
  const right = picks.some((pick) => pick.right);
  if (!opened && !endedHere.some(({ kind }) => kind === "opened")) return null;

  return (
    <section
      aria-label="Test intuition"
      className="lesson-question shrink-0 border-t border-border bg-card"
      data-expanded={expanded || undefined}
    >
      <p className="lesson-question-label text-sm text-muted-foreground">
        Test intuition
      </p>
      <button
        className="lesson-question-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls={choices}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Close answers" : "Test intuition"}
      </button>
      <div id={choices} className="lesson-choices">
        <p className="font-semibold leading-tight">{question}</p>
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
        <ul role="list" className="grid grid-cols-2 gap-2">
          {answers.map(({ letter, text }) => {
            const pick = picks.find(({ answer }) => answer === letter);
            const verdict = pick && verdictOf(pick);
            const asked =
              answering?.kind === "picked" && answering.answer === letter;
            return (
              <li key={letter} className="flex">
                <button
                  type="button"
                  onClick={() =>
                    ask({
                      kind: "picked",
                      answer: letter,
                      shown: { versionId, question: number },
                    })
                  }
                  disabled={!!answering || right || !!pick}
                  aria-busy={asked || undefined}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-3 rounded-lg border border-edge px-3 py-2 text-left text-base leading-snug focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary enabled:hover:border-primary disabled:cursor-default",
                    verdict?.answer,
                    asked && "border-primary",
                    !pick && !asked && answering && "opacity-60",
                    // The rest, once it is over: a hairline and quiet ink.
                    !pick && right && "border-border text-muted-foreground",
                  )}
                >
                  <Letter letter={letter} verdict={verdict} />
                  <span className="flex-1">
                    {text}
                    {verdict && (
                      <>
                        {" "}
                        {/* Its word beside its mark: never colour alone. */}
                        <span
                          className={cn(
                            "verdict-arrives text-micro font-strong whitespace-nowrap",
                            verdict.wordColour,
                          )}
                        >
                          {verdict.word}
                        </span>
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/**
 * How a picked answer is drawn (docs/design-spec.md §8.5): right, with a green
 * edge on its wash and its letter box filled green with a tick; or wrong, never
 * red, with a broken edge, no fill and a cross in its letter box. Each keeps
 * its word beside its mark.
 */
const verdicts = {
  right: {
    answer: "border-correct-edge bg-correct-wash",
    box: "bg-correct-edge text-on-correct",
    mark: "M4.5 12.5 9.5 17.5 19.5 6.5",
    word: "Right",
    wordColour: "text-correct",
  },
  wrong: {
    answer: "border-dashed",
    box: "bg-wash-strong text-foreground",
    mark: "M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5",
    word: "Wrong",
    wordColour: "text-foreground",
  },
} as const;

type Verdict = (typeof verdicts)[keyof typeof verdicts];

const verdictOf = (pick: Picked): Verdict =>
  verdicts[pick.right ? "right" : "wrong"];

/**
 * An answer's letter, in its box. A pick puts its tick or its cross in the box
 * in place of the letter, which a screen reader still hears. The mark fades in
 * with its word.
 */
function Letter({ letter, verdict }: { letter: string; verdict?: Verdict }) {
  return (
    <span
      className={cn(
        "grid size-[1.625rem] shrink-0 place-items-center rounded-1 text-micro font-strong",
        verdict?.box ?? "bg-wash-strong text-muted-foreground",
      )}
    >
      {verdict ? (
        <>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
            className="verdict-arrives size-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={verdict.mark} />
          </svg>
          <span className="sr-only">{letter}</span>
        </>
      ) : (
        letter
      )}
    </span>
  );
}
