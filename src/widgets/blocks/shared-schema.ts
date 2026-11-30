// The schema pieces every Building block shares: an amount, its tone, a named
// amount, what it says below zero and how its figure is written; and what a
// block in its own folder tells the server and the model about itself. Pure
// data, so the server, the browser and the tests can all read it.

import { CommonSchemas } from "@a2ui/web_core/v1_0";
import { z } from "zod";

/** An amount: a fixed figure, a path to a changeable amount, or a finance rule's call. */
export const amount = CommonSchemas.DynamicNumber;

export const tones = ["royal", "green", "plum", "rust", "grey"] as const;
export type Tone = (typeof tones)[number];

export const tone = z
  .enum(tones)
  .describe(
    "Its colour. An amount keeps its tone wherever it appears, and amounts that belong together share a pair: royal and green for the owners' money, plum and rust for borrowed money, grey for what never changes.",
  );

/** An amount the Widget shows, with its name. */
export const named = (example: string) =>
  z
    .object({
      label: z
        .string()
        .describe(`The amount's name, as the Widget brief has it: ${example}.`),
      amount,
    })
    .strict();

/** What an amount says when it falls below zero, where the brief words it. */
export const belowZero = z
  .string()
  .optional()
  .describe(
    "What it says when it falls below zero, where the Widget brief words it: Overdrawn: the cart would have to borrow. Without it, it says below zero.",
  );

/** How a figure is written, so a block writes it the way its Lesson Plan does. */
export const shownAs = z
  .object({
    decimals: z
      .number()
      .int()
      .min(0)
      .max(4)
      .describe(
        "How many places after the point it is written with, as the Lesson Plan writes it: 0 for 5,000, 2 for 840.28.",
      ),
    percent: z
      .boolean()
      .describe(
        "Whether it is written as a percent. A percent is given in points: 10 is written 10%.",
      ),
  })
  .strict();

export type ShownAs = z.infer<typeof shownAs>;

/**
 * A Building block in its own folder, as the server and the model know it:
 * its A2UI name and schema, and what ValueIt checks of it. Read through the
 * registry, `src/widgets/blocks/index.ts`.
 */
export type BlockApi<
  Schema extends z.AnyZodObject = z.AnyZodObject,
  Props = z.infer<Schema>,
> = {
  name: string;
  allowedParents: string[];
  schema: Schema;
  /**
   * What the model must know to use it, for the model: what it is, when to
   * use it, and how the Chatbot's words point at each amount it shows. The
   * model is sent the descriptions of the schema's properties but not the
   * schema's own, so this is sent in the set's instructions, after its name.
   */
  usage: string;
  /**
   * The rows of the Widget pane it takes with these properties, at the
   * smallest screen ValueIt supports, where the pane holds ten.
   */
  rows(props: Props): number;
  /** One line on its rows, for the model: "A FigureTable takes …". */
  rowsNote: string;
  /** What is wrong with it in a reply, one line each, naming it by its id. */
  check?(id: string, props: Props): string[];
};

/**
 * One Widget that uses a block, for the tests and the gallery: its pieces,
 * the amounts the Student can change at their starting values, and words the
 * Chatbot might say beside it, pointing at its amounts. The Widget's messages
 * are made from it with the set's current name.
 */
export type BlockSample = {
  /** The Widget's pieces: its frame first, then the block and its sliders. */
  components: Record<string, unknown>[];
  startsAt: Record<string, number | string>;
  words: string;
};
