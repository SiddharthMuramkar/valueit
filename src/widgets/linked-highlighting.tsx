"use client";

// Linked highlighting: the Chatbot's words about an amount carry that amount's
// colour, and touching them lights the amount in the Widget, so words and
// picture read as one. The Building blocks say which amounts they show; the
// conversation reads the Chatbot's words against them. A Widget's links light
// the amounts they land on, when their number changes.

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
  /** The amounts lit because a link's number changed when amounts last moved. */
  linkLit: ReadonlySet<string>;
  /** Lights what one block's links say, in place of what it lit before. */
  lightLinks(block: string, labels: readonly string[]): void;
};

const LinkedContext = createContext<Linked>({
  light() {},
  shown: new Map(),
  show: () => () => {},
  linkLit: new Set(),
  lightLinks() {},
});

/** Holds what is lit, for the words and the Widget inside it. */
export function LinkedHighlighting({ children }: { children: ReactNode }) {
  const [lit, setLit] = useState<string>();
  const [onScreen, setOnScreen] = useState<Shown[]>([]);
  const [byLinks, setByLinks] = useState<
    ReadonlyMap<string, readonly string[]>
  >(new Map());

  const light = useCallback(
    (label?: string) => setLit(label && amountNamed(label)),
    [],
  );
  const show = useCallback((label: string, tone?: Tone) => {
    const shown = { amount: amountNamed(label), tone };
    setOnScreen((before) => [...before, shown]);
    return () => setOnScreen((before) => before.filter((at) => at !== shown));
  }, []);
  const lightLinks = useCallback(
    (block: string, labels: readonly string[]) =>
      setByLinks((before) => {
        const after = new Map(before);
        if (labels.length > 0) after.set(block, labels);
        else after.delete(block);
        return after.size === 0 && before.size === 0 ? before : after;
      }),
    [],
  );
  const linked = useMemo<Linked>(() => {
    const shown = new Map<string, Tone | undefined>();
    for (const { amount, tone } of onScreen) {
      shown.set(amount, shown.get(amount) ?? tone);
    }
    const linkLit = new Set([...byLinks.values()].flat().map(amountNamed));
    return { lit, light, shown, show, linkLit, lightLinks };
  }, [lit, light, onScreen, show, byLinks, lightLinks]);

  return <LinkedContext value={linked}>{children}</LinkedContext>;
}

/**
 * Puts an amount a Building block shows where the Chatbot's words can point
 * at it. Returns the props that light it while words about it are touched, and
 * while a link that lands on it has just changed.
 */
export function useLinkedAmount(label: string, tone?: Tone) {
  const { lit, show, linkLit } = useContext(LinkedContext);
  useEffect(() => show(label, tone), [show, label, tone]);
  return {
    "data-amount": "",
    "data-lit": lit === amountNamed(label) || undefined,
    "data-link-lit": linkLit.has(amountNamed(label)) || undefined,
  };
}

/** Lights the amounts a block's links land on, by the block's own key. */
export const useLightLinks = () => useContext(LinkedContext).lightLinks;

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
  // Written and underlined in the tint of its tone. An amount with no tone of
  // its own is pointed at in ink, as a link is.
  const tone = shown.get(named);
  const colours = {
    "--words-tint": tone
      ? `var(--tone-${tone}-words)`
      : "var(--color-accent-text)",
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
