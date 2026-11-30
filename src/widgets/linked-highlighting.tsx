"use client";

// Linked highlighting: the Chatbot's words about an amount carry that amount's
// colour, and touching them lights the amount in the Widget, so words and
// picture read as one. The Building blocks say which amounts they show; the
// conversation reads the Chatbot's words against them.

import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { amountNamed, readWords, type Tone } from "./building-blocks";

type Shown = { amount: string; tone?: Tone };

type Linked = {
  /** The amount the Student is touching words about, if any. */
  lit?: string;
  light(label?: string): void;
  /** Each amount on screen, with its tone where it has one. */
  shown: ReadonlyMap<string, Tone | undefined>;
  /** Says an amount is on screen, until the returned function is called. */
  show(label: string, tone?: Tone): () => void;
};

const LinkedContext = createContext<Linked>({
  light() {},
  shown: new Map(),
  show: () => () => {},
});

/** Holds what is lit, for the words and the Widget inside it. */
export function LinkedHighlighting({ children }: { children: ReactNode }) {
  const [lit, setLit] = useState<string>();
  const [onScreen, setOnScreen] = useState<Shown[]>([]);

  const light = useCallback(
    (label?: string) => setLit(label && amountNamed(label)),
    [],
  );
  const show = useCallback((label: string, tone?: Tone) => {
    const shown = { amount: amountNamed(label), tone };
    setOnScreen((before) => [...before, shown]);
    return () => setOnScreen((before) => before.filter((at) => at !== shown));
  }, []);
  const linked = useMemo<Linked>(() => {
    const shown = new Map<string, Tone | undefined>();
    for (const { amount, tone } of onScreen) {
      shown.set(amount, shown.get(amount) ?? tone);
    }
    return { lit, light, shown, show };
  }, [lit, light, onScreen, show]);

  return <LinkedContext value={linked}>{children}</LinkedContext>;
}

/**
 * Puts an amount a Building block shows where the Chatbot's words can point
 * at it. Returns the props that light it while words about it are touched.
 */
export function useLinkedAmount(label: string, tone?: Tone) {
  const { lit, show } = useContext(LinkedContext);
  useEffect(() => show(label, tone), [show, label, tone]);
  return {
    "data-amount": "",
    "data-lit": lit === amountNamed(label) || undefined,
  };
}

/** The Chatbot's words, with its words about an amount linked to it. */
export function LinkedWords({ words }: { words: string }) {
  return readWords(words).map((part, place) =>
    typeof part === "string" ? (
      part
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the words never change once said
      <WordsAbout key={place} amount={part.about}>
        {part.words}
      </WordsAbout>
    ),
  );
}

function WordsAbout({
  amount,
  children,
}: {
  amount: string;
  children: string;
}) {
  const { lit, light, shown } = useContext(LinkedContext);
  const named = amountNamed(amount);
  // With nothing on screen to point at, they are plain words.
  if (!shown.has(named)) return children;
  const tone = shown.get(named);
  const colours = {
    "--words-tone": tone ? `var(--tone-${tone})` : "var(--primary)",
    "--words-tint": tone ? `var(--tone-${tone}-words)` : "var(--link)",
  } as CSSProperties;

  return (
    <button
      type="button"
      className="words-about-an-amount"
      data-lit={lit === named || undefined}
      style={colours}
      onPointerEnter={(event) => {
        // A finger lights it by tapping, which leaves the words lit.
        if (event.pointerType !== "touch") light(amount);
      }}
      onPointerLeave={() => light(undefined)}
      onFocus={() => light(amount)}
      onBlur={() => light(undefined)}
      onClick={() => light(amount)}
    >
      {children}
    </button>
  );
}
