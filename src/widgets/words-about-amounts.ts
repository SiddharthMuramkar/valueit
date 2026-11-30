// How the Chatbot's words point at an amount on screen, for linked
// highlighting. A leaf of its own, so the Building blocks' views can light an
// amount without importing the set they belong to.

/** One part of the Chatbot's words: plain words, or words about an amount. */
export type WordsPart = string | { words: string; about: string };

/**
 * Linked highlighting: the Chatbot points at an amount by writing its words as
 * [its words](amount:Label), with the label the Widget shows for the amount.
 */
const pointer = /\[([^\]\n]+)\]\(amount:([^)\n]+)\)/g;

/** Reads the Chatbot's words into plain words and words about an amount. */
export function readWords(words: string): WordsPart[] {
  const parts: WordsPart[] = [];
  let after = 0;
  for (const found of words.matchAll(pointer)) {
    if (found.index > after) parts.push(words.slice(after, found.index));
    parts.push({ words: found[1], about: found[2].trim() });
    after = found.index + found[0].length;
  }
  if (after < words.length) parts.push(words.slice(after));
  return parts;
}

/**
 * The amount a label names, so that words point at it however the Chatbot
 * capitalised or spaced its label.
 */
export const amountNamed = (label: string) =>
  label.trim().replaceAll("’", "'").replace(/\s+/g, " ").toLowerCase();
