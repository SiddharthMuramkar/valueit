// The Building blocks: what the Chatbot may build a Widget from, as A2UI
// components, the finance rules it may call by name to work out figures, and
// how its words point at an amount. This is the set's description only. The browser draws it in
// `building-block-views.tsx`; the server reads replies against it in
// `widget-reply.ts`. A new block goes in a folder of its own, listed in
// `blocks/index.ts`, which every list here reads.

import type { AgentToRendererMessage } from "@a2ui/web_core/v1_0";
import { CommonSchemas } from "@a2ui/web_core/v1_0";
import { z } from "zod";
import { registeredBlocks } from "./blocks";
import {
  amount,
  type BlockApi,
  type BlockSample,
  belowZero,
  named,
  tone,
} from "./blocks/shared-schema";
import { financeRules } from "./finance-rules";

export type { Tone } from "./blocks/shared-schema";
export {
  amountNamed,
  readWords,
  type WordsPart,
} from "./words-about-amounts";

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
 * 5 adds Bridge, SideBySide, Links and TwoWaySwitch.
 * readable-charts adds LedgerStacks, ItemisedBridge and MarkedSwitch for new Widgets.
 * personal-widgets adds the AskChatbot control and checked piece updates.
 * more-finance-rules adds the finance rules for Corporate Finance and Valuation.
 * statistics-and-fundamentals adds the blocks in folders of their own, listed
 * in `blocks/index.ts`, for Statistics for Finance and Fundamentals of Finance,
 * and the finance rules standardDeviation, correlation, slope, percentile, pick
 * and naturalLog.
 */
export const buildingBlockSetNames = [
  "https://value-it.xyz/building-blocks/1",
  "https://value-it.xyz/building-blocks/2",
  "https://value-it.xyz/building-blocks/3",
  "https://value-it.xyz/building-blocks/personal-widgets",
  "https://value-it.xyz/building-blocks/5",
  "https://value-it.xyz/building-blocks/readable-charts",
  "https://value-it.xyz/building-blocks/more-finance-rules",
  "https://value-it.xyz/building-blocks/statistics-and-fundamentals",
] as const;

/** The name of this version of the Building block set. */
export const buildingBlocksId =
  buildingBlockSetNames[buildingBlockSetNames.length - 1];

export const WidgetFrameApi = {
  name: "Widget",
  allowedParents: ["Surface"],
  allowedChildren: [
    "BlockStacks",
    "LedgerStacks",
    "PaymentSplit",
    "StepDown",
    "Bridge",
    "ItemisedBridge",
    "SideBySide",
    "Links",
    "TwoWaySwitch",
    "MarkedSwitch",
    "AmountSlider",
    "AskChatbot",
    ...registeredBlocks.map(({ api }) => api.name),
  ],
  schema: z
    .object({
      title: z
        .string()
        .describe("The Widget's title, as its Widget brief names it."),
      pairedWithNext: z
        .array(z.number().int().positive())
        .optional()
        .describe(
          "Positions in children, counted from 1, to place in the left column beside the following child, in two equally wide columns. Pair short controls, or a bridge and its links, to fit the pane.",
        ),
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
  allowedParents: ["Widget", "SideBySide", "TwoWaySwitch", "MarkedSwitch"],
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
                        "The amount the block stands for. Below zero, it hangs below the floor, labelled.",
                      ),
                      belowZero,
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
  allowedParents: ["Widget", "SideBySide"],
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

export const BridgeApi = {
  name: "Bridge",
  rows: 4,
  allowedParents: ["Widget"],
  schema: z
    .object({
      date: z
        .string()
        .optional()
        .describe("The period the bridge crosses: Over the year."),
      lowest: z
        .number()
        .max(0)
        .describe(
          "The left end of the scale, at or below zero: low enough for the lowest the amount reaches on the way in the settings the Widget brief uses. Where the Student takes it further, the scale stretches to show it.",
        ),
      highest: z
        .number()
        .positive()
        .describe(
          "The right end of the scale: high enough for the highest the amount reaches on the way in the settings the Widget brief uses. Where the Student takes it further, the scale stretches to show it.",
        ),
      start: z
        .object({
          label: z
            .string()
            .describe(
              "The amount's name, as the Widget brief has it: Cash at the start.",
            ),
          amount,
          tone,
        })
        .strict()
        .describe("The opening amount, a bar from zero."),
      steps: z
        .array(
          z
            .object({
              label: z
                .string()
                .describe(
                  "The step's name, as the Widget brief has it: Cash for investing.",
                ),
              amount: amount.describe(
                "What the step adds: above zero for money in, below zero for money out, as the brief's table works it out. It is written with its plus or its minus.",
              ),
              parts: z
                .array(named("Wear added back"))
                .min(1)
                .max(4)
                .optional()
                .describe(
                  "The amounts the step is made of, each with its name, written small beneath it: Net income, Wear added back.",
                ),
              tone,
            })
            .strict(),
        )
        .min(1)
        .max(6)
        .describe(
          "The steps from the opening amount to the closing one, in order. Each is a block from where the amount stood after the step before it.",
        ),
      end: z
        .object({
          label: z
            .string()
            .describe(
              "The amount's name, as the Widget brief has it: Cash at the end.",
            ),
          amount: amount.describe(
            "The closing amount, a bar from zero: the opening amount with every step added, with add. Below zero, it reaches past the floor, labelled.",
          ),
          belowZero,
          tone,
        })
        .strict(),
    })
    .strict()
    .describe(
      "A bridge from an opening amount to a closing amount, line by line on one scale: each step a block from where the amount stood, money in as a plus and money out as a minus, with what it is made of beneath it. Use it for a cash flow statement, from cash at the start to cash at the end.",
    ),
};

/** New drawings get their own names so saved Widgets keep their original presentation. */
export const LedgerStacksApi = { ...BlockStacksApi, name: "LedgerStacks" };
export const ItemisedBridgeApi = { ...BridgeApi, name: "ItemisedBridge" };
export const isStackBlock = (name: unknown) =>
  name === BlockStacksApi.name || name === LedgerStacksApi.name;

export const SideBySideApi = {
  name: "SideBySide",
  rows: 0,
  allowedParents: ["Widget"],
  allowedChildren: ["LedgerStacks", "BlockStacks", "StepDown"],
  schema: z
    .object({
      lowest: z
        .number()
        .max(0)
        .describe(
          "The foot of the one scale both cases are drawn on, at or below zero: low enough for the lowest either goes in the settings the Widget brief uses. Where the Student takes a block further, the scale stretches for both.",
        ),
      highest: z
        .number()
        .positive()
        .describe(
          "The top of the one scale: high enough for the highest either reaches in the settings the Widget brief uses. Where the Student takes a block further, the scale stretches for both.",
        ),
      cases: z
        .array(
          z
            .object({
              label: z.string().describe("The case's name: Day one."),
              child: CommonSchemas.ComponentId.describe(
                "The Building block that shows it.",
              ),
            })
            .strict(),
        )
        .min(2)
        .max(2)
        .describe("The two cases, left then right."),
      note: z
        .string()
        .optional()
        .describe(
          "One line beneath both, about what they share: Recorded at what it cost.",
        ),
    })
    .strict()
    .describe(
      "Two cases side by side on one scale, so they can be compared honestly: each case is one Building block with its name above it. Both are drawn on this scale, whatever scale the blocks inside give themselves.",
    ),
};

export const LinksApi = {
  name: "Links",
  rows: 3,
  allowedParents: ["Widget"],
  schema: z
    .object({
      title: z
        .string()
        .describe(
          "What the links show, as a short heading: Where the year lands.",
        ),
      links: z
        .array(
          z
            .object({
              label: z
                .string()
                .describe(
                  "The amount's name, as the Widget brief has it: Profit kept.",
                ),
              amount,
              landsOn: z
                .array(z.string())
                .min(1)
                .max(4)
                .describe(
                  "The amounts it lands on elsewhere on the Widget, by the labels they show: Left for Maya.",
                ),
            })
            .strict(),
        )
        .min(1)
        .max(8)
        .describe("Each link: an amount, then where it lands."),
    })
    .strict()
    .describe(
      "Links from amounts to the amounts they land on elsewhere on the Widget. When a link's number changes, it lights up, and so does every amount it lands on, so the Student can follow one number to the places it moves. Use it to show how the statements connect.",
    ),
};

export const TwoWaySwitchApi = {
  name: "TwoWaySwitch",
  rows: 1,
  allowedParents: ["Widget"],
  allowedChildren: ["LedgerStacks", "BlockStacks"],
  schema: z
    .object({
      label: z
        .string()
        .describe(
          "What the switch chooses: The coffee machine is recorded at.",
        ),
      value: CommonSchemas.DynamicString.describe(
        'The option chosen: always a path into the data model, {"@path": "/recordedAt"}, which starts at one of the two options, word for word.',
      ),
      sides: z
        .array(
          z
            .object({
              option: z
                .string()
                .describe(
                  "The option's words, as the Widget brief has them: What it cost.",
                ),
              child: CommonSchemas.ComponentId.describe(
                "The Building block shown while it is chosen.",
              ),
            })
            .strict(),
        )
        .min(2)
        .max(2)
        .describe("The two options, in the order the switch shows them."),
    })
    .strict()
    .describe(
      "A two-way switch: the Student chooses one of two options, and the Widget shows that option's Building block in its place. Use it where a Widget brief shows the same thing two ways, such as at what it cost or at today's estimate. Work out each side's figures with the finance rules; the switch only chooses which side is shown.",
    ),
};

export const MarkedSwitchApi = { ...TwoWaySwitchApi, name: "MarkedSwitch" };
export const isSwitchBlock = (name: unknown) =>
  name === TwoWaySwitchApi.name || name === MarkedSwitchApi.name;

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
  LedgerStacksApi,
  PaymentSplitApi,
  StepDownApi,
  BridgeApi,
  ItemisedBridgeApi,
  SideBySideApi,
  LinksApi,
  TwoWaySwitchApi,
  MarkedSwitchApi,
  AmountSliderApi,
  ...registeredBlocks.map(({ api }) => api),
];

/**
 * How many rows the Widget pane holds under a Widget's title, at the smallest
 * screen ValueIt supports, about 1366 × 650. Each Building block in a Widget
 * takes its `rows`: a slider one, the stacks four, so that they can be read.
 */
export const widgetPaneRows = 10;

/**
 * The keys A2UI allows on every piece beside its own properties, in v1.0's
 * spelling and the older bare one. A2UI checks them itself, and keeps a
 * piece's accessibility among its properties as `@accessibility`.
 */
const keysOfEveryPiece = ["accessibility", "metadata", "catalogId"].flatMap(
  (key) => [key, `@${key}`],
);

/** A piece of a block in a folder of its own, as its block reads it. */
export type ReadPiece =
  | { api: BlockApi; props: Record<string, unknown>; refused?: never }
  | { api: BlockApi; props?: never; refused: string };

/**
 * A piece of a block in a folder of its own, read with its block's schema:
 * its properties without the keys A2UI allows on every piece, unless the
 * schema declares one as its own. A piece the schema still refuses is wrong
 * in the reply, and comes back with why, never as a piece with no check and
 * no rows. Gives nothing for a piece of any other block.
 */
export function readRegisteredPiece(
  type: unknown,
  properties: unknown,
): ReadPiece | undefined {
  const api = registeredBlocks.find((block) => block.api.name === type)?.api;
  if (!api) return undefined;
  const own =
    typeof properties === "object" && properties !== null
      ? Object.fromEntries(
          Object.entries(properties).filter(
            ([key]) =>
              !keysOfEveryPiece.includes(key) || key in api.schema.shape,
          ),
        )
      : properties;
  const read = api.schema.safeParse(own);
  if (read.success) return { api, props: read.data };
  const why = read.error.issues.map(({ path, message }) =>
    path.length > 0 ? `${path.join(".")}: ${message}` : message,
  );
  return { api, refused: why.join("; ") };
}

/**
 * The rows of the Widget pane a Building block takes. The frame takes none. A
 * block in a folder of its own says from its properties; a piece its schema
 * refuses fits no pane.
 */
export function rowsTakenBy(block: string, properties?: unknown) {
  const read = readRegisteredPiece(block, properties);
  if (read?.refused !== undefined) return Number.POSITIVE_INFINITY;
  if (read) return read.api.rows(read.props);
  const api = buildingBlockApis.find(({ name }) => name === block);
  return api && "rows" in api && typeof api.rows === "number" ? api.rows : 0;
}

/** The frame's visual rows, in reading order. Paired children share one row. */
export function childRows<T>(children: T[], pairedWithNext: number[] = []) {
  const rows: T[][] = [];
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const row = [child];
    if (pairedWithNext.includes(i + 1) && i + 1 < children.length)
      row.push(children[++i]);
    rows.push(row);
  }
  return rows;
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

/** The A2UI messages that build a block's sample Widget, under today's name of the set. */
export function sampleWidget(
  { components, startsAt }: BlockSample,
  surfaceId = "W1",
): WidgetMessages {
  return [
    {
      version: "1.0",
      createSurface: { surfaceId, catalogId: buildingBlocksId },
    },
    { version: "1.0", updateComponents: { surfaceId, components } },
    {
      version: "1.0",
      updateDataModel: { surfaceId, path: "/", value: startsAt },
    },
  ] as WidgetMessages;
}

/** How the Chatbot builds a Widget from the set. */
export const buildingBlockInstructions = `Build each Widget as one new surface with this catalog. Its root is a Widget holding the Building blocks its Widget brief needs.

- The data model holds only what the Student can change: each amount at its starting value, and each two-way switch at its starting option. Give each amount an AmountSlider bound to it with {"@path": "/name"}, with the brief's range and step, and each switch a TwoWaySwitch bound the same way.
- Write a fixed figure as a plain number.
- Work out every other figure by calling a finance rule by name, with its amounts in the order the brief's table gives them: {"@call": "subtract", "args": {"amounts": [{"@path": "/loan"}, 500]}}. An amount can itself be another rule's call, at most five calls deep. Where that would go deeper, put the amounts of a sum straight into one add or subtract, which take any number of amounts, rather than calling add or subtract inside it. A percent is given in points: 10 means 10%.
- Never write arithmetic, and never put a worked-out figure in the data model or write it as a fixed figure.
- Linked highlighting: in your words, point at an amount on screen by writing [your words](amount:Label), with the label the Widget shows for it: [what is left for Maya](amount:Left for Maya). The words take the amount's colour, and touching them lights it in the Widget.
- Build new balance sheets with LedgerStacks, cash bridges with ItemisedBridge and two-way choices with MarkedSwitch. Keep the original block names when editing a saved Widget.${registeredBlocks.map(({ api }) => `\n- ${api.name}: ${api.usage}`).join("")}
- Fit the Widget pane: it holds ${widgetPaneRows} rows. BlockStacks takes ${BlockStacksApi.rows}, PaymentSplit ${PaymentSplitApi.rows}, StepDown ${StepDownApi.rows}, AskChatbot one, and an AmountSlider ${AmountSliderApi.rows}. Bridge takes four and Links three. SideBySide takes the larger of its cases, and TwoWaySwitch takes one plus its larger side.${registeredBlocks.map(({ api }) => ` ${api.rowsNote}`).join("")} A pair of children in a frame takes the larger child’s rows.

To change a Widget already on screen, set an amount: send one updateDataModel for that Widget's surface, with the path its AmountSlider is bound to and a new value inside the slider's range and on its step: {"version": "1.0", "updateDataModel": {"surfaceId": "W2", "path": "/loan", "value": 800}}. Send one for each amount you set, and say in your words what you set and why. Never set a fixed or worked-out figure. Change a Widget the cheapest way that works. If setting an amount cannot do it, send updateComponents for its existing surfaceId: replace a piece by id, or add a new piece and include its id in its parent's children. Preserve the other pieces and amounts. Include an AskChatbot button only when the Student should be able to ask about this view. When the Student asks for a separate example, or the existing Widget cannot show it, create a whole new surface with its own unique id. ValueIt puts it in a tab tagged "Built for you".`;
