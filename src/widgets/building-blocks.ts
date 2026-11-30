// The Building blocks: what the Chatbot may build a Widget from, as A2UI
// components, the finance rules it may call by name to work out figures, and
// how its words point at an amount. This is the set's description only. The browser draws it in
// `building-block-views.tsx`; the server reads replies against it in
// `widget-reply.ts`.

import type { AgentToRendererMessage } from "@a2ui/web_core/v1_0";
import { CommonSchemas } from "@a2ui/web_core/v1_0";
import { z } from "zod";
import { financeRules } from "./finance-rules";

/** The A2UI messages that build one Widget. */
export type WidgetMessages = AgentToRendererMessage[];

/**
 * Every name the Building block set has had, oldest first. Each version has
 * its own name, and a saved Widget carries the name it was built under. A
 * version only adds to the one before: a block or finance rule a saved Widget
 * may use is never changed or taken away, so a Widget saved under an older
 * name opens with today's set. A change that would alter one is a new block.
 *
 * 2 tells the Chatbot how to set an amount on a Widget on screen.
 * 3 adds PaymentSplit, StepDown and linked highlighting.
 * personal-widgets adds the AskChatbot control and checked piece updates.
 */
export const buildingBlockSetNames = [
  "https://value-it.xyz/building-blocks/1",
  "https://value-it.xyz/building-blocks/2",
  "https://value-it.xyz/building-blocks/3",
  "https://value-it.xyz/building-blocks/personal-widgets",
] as const;

/** The name of this version of the Building block set. */
export const buildingBlocksId =
  buildingBlockSetNames[buildingBlockSetNames.length - 1];

const amount = CommonSchemas.DynamicNumber;

const tones = ["royal", "green", "plum", "rust", "grey"] as const;
export type Tone = (typeof tones)[number];

const tone = z
  .enum(tones)
  .describe(
    "Its colour. An amount keeps its tone wherever it appears, and amounts that belong together share a pair: royal and green for the owners' money, plum and rust for borrowed money, grey for what never changes.",
  );

/** An amount the Widget shows, with its name. */
const named = (example: string) =>
  z
    .object({
      label: z
        .string()
        .describe(`The amount's name, as the Widget brief has it: ${example}.`),
      amount,
    })
    .strict();

export const WidgetFrameApi = {
  name: "Widget",
  allowedParents: ["Surface"],
  allowedChildren: [
    "BlockStacks",
    "PaymentSplit",
    "StepDown",
    "AmountSlider",
    "AskChatbot",
  ],
  schema: z
    .object({
      title: z
        .string()
        .describe("The Widget's title, as its Widget brief names it."),
      children: CommonSchemas.ChildList.describe(
        "Its Building blocks, top to bottom: what the Student must see, then a slider for each amount they can change.",
      ),
    })
    .strict()
    .describe(
      "The frame of a Widget: its title, then its Building blocks one under another. Every Widget has one, as its root.",
    ),
};

export const BlockStacksApi = {
  name: "BlockStacks",
  rows: 4,
  allowedParents: ["Widget"],
  schema: z
    .object({
      date: z
        .string()
        .optional()
        .describe("The day or the period the stacks show: Day one."),
      lowest: z
        .number()
        .max(0)
        .describe(
          "The foot of the scale, at or below zero: low enough for the lowest any block can go, whatever the Student sets.",
        ),
      highest: z
        .number()
        .positive()
        .describe(
          "The top of the scale: high enough for the tallest any stack can stand, whatever the Student sets.",
        ),
      stacks: z
        .array(
          z
            .object({
              label: z.string().describe("The stack's name: Owns."),
              total: amount.describe(
                "The stack's total, worked out with the add finance rule.",
              ),
              blocks: z
                .array(
                  z
                    .object({
                      label: z
                        .string()
                        .describe(
                          "The amount's name, as the Widget brief has it: Owes the bank.",
                        ),
                      group: z
                        .string()
                        .optional()
                        .describe(
                          "Its group, shown as a small label: fixed asset, current asset, debt, equity.",
                        ),
                      amount: amount.describe(
                        "The amount the block stands for. Below zero, it hangs below the floor, labelled below zero.",
                      ),
                      tone,
                    })
                    .strict(),
                )
                .min(1)
                .max(6)
                .describe("Its blocks, from the floor up."),
            })
            .strict(),
        )
        .min(1)
        .max(4),
    })
    .strict()
    .describe(
      "Labelled stacks of blocks side by side on one scale, each with its total on top. Use it to show amounts that add up, and two sides that balance.",
    ),
};

export const PaymentSplitApi = {
  name: "PaymentSplit",
  rows: 4,
  allowedParents: ["Widget"],
  schema: z
    .object({
      amount: named("Price the company sells for").describe(
        "The one amount that is split.",
      ),
      highest: z
        .number()
        .positive()
        .describe(
          "The end of the scale: high enough for the most the amount, or anything put in, can be, whatever the Student sets.",
        ),
      claims: z
        .array(
          z
            .object({
              label: z.string().describe("Who is paid: The bank."),
              putIn: named("Bank loan").describe(
                "What they put in, or are owed.",
              ),
              gets: named("Bank gets").describe(
                "Their share of the amount: up to what they are owed, with smaller; the last gets what is left, with subtract.",
              ),
              loss: named("Bank's loss")
                .optional()
                .describe(
                  "What they lose: what they put in less what they get, with subtract. Above zero, it is a loss.",
                ),
              gainOrLoss: named("Maya's gain or loss")
                .optional()
                .describe(
                  "Their gain or loss against what they put in: what they get less what they put in, with subtract. Below zero, it is a loss.",
                ),
              tone,
            })
            .strict(),
        )
        .min(2)
        .max(4)
        .describe(
          "Those paid from the amount, in payment order: whoever is paid first comes first.",
        ),
    })
    .strict()
    .describe(
      "One amount split in payment order: each in turn is paid from it, up to what they are owed, and the last gets whatever is left, which can be nothing. Each share stands on one scale beside what that one put in, with their gain or loss beside it.",
    ),
};

export const StepDownApi = {
  name: "StepDown",
  rows: 6,
  allowedParents: ["Widget"],
  schema: z
    .object({
      date: z
        .string()
        .optional()
        .describe("The period the lines cover: Over the year."),
      lowest: z
        .number()
        .max(0)
        .describe(
          "The left end of the scale, at or below zero: low enough for the lowest any line can reach, whatever the Student sets.",
        ),
      highest: z
        .number()
        .positive()
        .describe(
          "The right end of the scale: high enough for the highest any line can reach, whatever the Student sets.",
        ),
      lines: z
        .array(
          z
            .object({
              kind: z
                .enum(["start", "cost", "profit"])
                .describe(
                  "start: the amount at the top, such as sales, a bar from zero. cost: a block stepping down from where the line above it ends. profit: what is left after the costs above it, a bar from zero; below zero it is drawn as a loss.",
                ),
              label: z
                .string()
                .describe(
                  "The amount's name, as the Widget brief has it: Gross profit.",
                ),
              amount,
              measures: z
                .string()
                .optional()
                .describe(
                  "For a profit, one line on what it measures: How profitable is the business?",
                ),
              tone,
            })
            .strict(),
        )
        .min(2)
        .max(12)
        .describe(
          "Its lines, top to bottom: the start, then each cost, with each profit after the costs it is left after.",
        ),
    })
    .strict()
    .describe(
      "Sales stepping down through costs to profit, line by line on one scale: each cost a block stepping down, and each profit figure a bar with one line on what it measures. When an amount moves, the lines that change light up and the others are marked unchanged.",
    ),
};

export const AmountSliderApi = {
  name: "AmountSlider",
  rows: 1,
  allowedParents: ["Widget"],
  schema: z
    .object({
      label: z
        .string()
        .describe("The amount's name, as the Widget brief has it: Bank loan."),
      value: amount.describe(
        'The amount the Student can change: always a path into the data model, {"@path": "/loan"}.',
      ),
      min: z.number().describe("The least it can be, from the Widget brief."),
      max: z.number().describe("The most it can be, from the Widget brief."),
      step: z
        .number()
        .positive()
        .describe("The step it moves in, from the Widget brief."),
    })
    .strict()
    .describe(
      "A labelled slider with its number, for one amount the Student can change. A typed number keeps to the range and the step.",
    ),
};

export const AskChatbotApi = {
  name: "AskChatbot",
  rows: 1,
  allowedParents: ["Widget"],
  schema: z
    .object({
      label: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .describe(
          "The question or instruction the Student can send by pressing the button.",
        ),
    })
    .strict()
    .describe(
      "A button that starts a Lesson turn when the Student presses it.",
    ),
};

export const buildingBlockApis = [
  AskChatbotApi,
  WidgetFrameApi,
  BlockStacksApi,
  PaymentSplitApi,
  StepDownApi,
  AmountSliderApi,
];

/**
 * How many rows the Widget pane holds under a Widget's title, at the smallest
 * screen ValueIt supports, about 1366 × 650. Each Building block in a Widget
 * takes its `rows`: a slider one, the stacks four, so that they can be read.
 */
export const widgetPaneRows = 10;

/** The rows of the Widget pane a Building block takes. The frame takes none. */
export function rowsTakenBy(block: string) {
  const api = buildingBlockApis.find(({ name }) => name === block);
  return api && "rows" in api ? api.rows : 0;
}

/** Each finance rule, as a function a Widget calls by name. */
export const financeRuleApis = financeRules.map(
  ({ name, description, inputs }) => {
    const list = z.array(amount).min(inputs.fewest);
    return {
      name,
      returnType: "number" as const,
      allowedCallers: "rendererOnly" as const,
      description,
      schema: z
        .object({
          amounts: (Number.isFinite(inputs.most)
            ? list.max(inputs.most)
            : list
          ).describe(
            "The amounts, in the order the Widget brief's table gives them. Each is a number, a path, or another finance rule's call.",
          ),
        })
        .strict(),
    };
  },
);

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

/** How the Chatbot builds a Widget from the set. */
export const buildingBlockInstructions = `Build each Widget as one new surface with this catalog. Its root is a Widget holding the Building blocks its Widget brief needs.

- The data model holds only the amounts the Student can change, each at its starting value. Give each one an AmountSlider bound to it with {"@path": "/name"}, with the brief's range and step.
- Write a fixed figure as a plain number.
- Work out every other figure by calling a finance rule by name, with its amounts in the order the brief's table gives them: {"@call": "subtract", "args": {"amounts": [{"@path": "/loan"}, 500]}}. An amount can itself be another rule's call. A percent is given in points: 10 means 10%.
- Never write arithmetic, and never put a worked-out figure in the data model or write it as a fixed figure.
- Linked highlighting: in your words, point at an amount on screen by writing [your words](amount:Label), with the label the Widget shows for it: [what is left for Maya](amount:Left for Maya). The words take the amount's colour, and touching them lights it in the Widget.
- Fit the Widget pane: it holds ${widgetPaneRows} rows. BlockStacks takes ${BlockStacksApi.rows}, PaymentSplit ${PaymentSplitApi.rows}, StepDown ${StepDownApi.rows}, AskChatbot one, and an AmountSlider ${AmountSliderApi.rows}.

To change a Widget already on screen, set an amount: send one updateDataModel for that Widget's surface, with the path its AmountSlider is bound to and a new value inside the slider's range and on its step: {"version": "1.0", "updateDataModel": {"surfaceId": "W2", "path": "/loan", "value": 800}}. Send one for each amount you set, and say in your words what you set and why. Never set a fixed or worked-out figure. Change a Widget the cheapest way that works. If setting an amount cannot do it, send updateComponents for its existing surfaceId: replace a piece by id, or add a new piece and include its id in its parent's children. Preserve the other pieces and amounts. Include an AskChatbot button only when the Student should be able to ask about this view. When the Student asks for a separate example, or the existing Widget cannot show it, create a whole new surface with its own unique id. ValueIt puts it in a tab tagged "Built for you".`;
