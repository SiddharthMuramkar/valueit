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
        {expanded ? "Back to Widget" : "Test intuition"}
      </button>
      <div id={choices} className="lesson-choices">
        <p className="font-semibold leading-tight">{question}</p>
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
        <ul role="list" className="grid grid-cols-2 gap-2">
          {answers.map(({ letter, text }) => {
            const pick = picks.find(({ answer }) => answer === letter);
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
                    "flex w-full cursor-pointer items-start gap-3 rounded-lg border-2 border-border px-3 py-2 text-left text-base leading-snug focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary enabled:hover:border-primary disabled:cursor-default",
                    pick?.right && "border-(--tone-green)",
                    pick && !pick.right && "border-(--tone-rust)",
                    asked && "border-primary",
                    !pick && !asked && answering && "opacity-60",
                    !pick && right && "opacity-60",
                  )}
                >
                  <span className="font-medium">{letter}</span>
                  <span className="flex-1">
                    {text}
                    {pick && (
                      <>
                        {" "}
                        <Mark right={pick.right} />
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

/** A pick's mark: a tick and a word, or a cross and a word. Never colour alone. */
function Mark({ right }: { right: boolean }) {
  return right ? (
    <span className="shrink-0 font-semibold whitespace-nowrap text-[#6fe3b0]">
      <span aria-hidden="true">✓</span> Right
    </span>
  ) : (
    <span className="shrink-0 font-semibold whitespace-nowrap text-[#ff9f85]">
      <span aria-hidden="true">✗</span> Wrong
    </span>
  );
}
