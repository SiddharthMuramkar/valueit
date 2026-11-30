import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";
import {
  type LessonPlan,
  readLessonPlan,
} from "@/lesson-plans/read-lesson-plan";
import { type RegisteredBlock, registeredBlocks } from "@/widgets/blocks";
import { buildingBlocksId } from "@/widgets/building-blocks";
import { financeRuleNames } from "@/widgets/finance-rules";
import { checkReply, describeBuildingBlocks } from "@/widgets/widget-reply";

// What the model is told of the Building blocks on each turn. Every finance
// rule's description goes with it, so only the base rules and those the
// turn's Lesson Plan names in its tables are told. A made-up rule stands in
// for the rules other Lessons will bring: Lesson 1 names none of them.

vi.mock("@/widgets/finance-rules", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/widgets/finance-rules")>();
  return {
    ...actual,
    financeRules: [
      ...actual.financeRules,
      {
        name: "madeUpSpread",
        description: "A made-up rule that only one Lesson's tables name.",
        inputs: { fewest: 2, most: 2 },
      },
    ],
  };
});

const baseRules = [
  "add",
  "subtract",
  "smaller",
  "percentage",
  "tax",
  "presentValue",
  "presentValueOfPayments",
];

/** How the description names a finance rule a figure can call. */
const told = (rule: string) => `"@call":{"const":"${rule}"}`;

function lessonOne() {
  const read = readLessonPlan(
    readFileSync(
      "docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md",
      "utf8",
    ),
  );
  if (!read.ok) throw new Error("Lesson 1's Plan does not read");
  return read.plan;
}

/** A Plan whose one table works an amount out with the made-up rule. */
const namingTheMadeUpRule = {
  widgetBriefs: [
    {
      amounts: [
        { kind: "rule", name: "Spread", rule: "madeUpSpread", from: [1, 2] },
      ],
    },
  ],
} as unknown as Pick<LessonPlan, "widgetBriefs">;

/**
 * How long the text sent with a Lesson 1 turn is today, without the blocks
 * in folders of their own. A small margin leaves room for a reworded
 * description. Adding a block in a folder of its own changes neither: each
 * such block is held to its own share below.
 */
const lessonOneToday = 48_208;
const smallMargin = 1_000;

/**
 * The most a block in a folder of its own may add to every turn: its schema
 * as the model reads it, its name among the Widget's children, its usage and
 * its rows note.
 */
const mostOneBlockAdds = 4_000;

/**
 * How long the text sent with a Lesson 1 turn is with only these blocks in
 * folders of their own: the set and its description are loaded afresh, with
 * the registry holding these alone.
 */
async function lessonOneToldWith(blocks: RegisteredBlock[]) {
  vi.resetModules();
  vi.doMock("@/widgets/blocks", () => ({ registeredBlocks: blocks }));
  try {
    const afresh = await import("@/widgets/widget-reply");
    return afresh.describeBuildingBlocks(lessonOne()).length;
  } finally {
    vi.doUnmock("@/widgets/blocks");
    vi.resetModules();
  }
}

test("a turn is told the base finance rules whatever its Plan names, and not a rule its Plan's tables do not name", () => {
  const description = describeBuildingBlocks(lessonOne());

  for (const rule of baseRules) expect(description).toContain(told(rule));
  expect(description).not.toContain("madeUpSpread");
});

test("a Lesson 1 turn is told none of the finance rules added for other Topics, so adding them does not grow it", () => {
  const description = describeBuildingBlocks(lessonOne());
  const added = financeRuleNames.filter((rule) => !baseRules.includes(rule));

  expect(added).toContain("standardDeviation");
  for (const rule of added) expect(description).not.toContain(told(rule));
});

test("a turn whose Plan's tables name a rule is told it too", () => {
  const description = describeBuildingBlocks(namingTheMadeUpRule);

  expect(description).toContain(told("madeUpSpread"));
  for (const rule of baseRules) expect(description).toContain(told(rule));
});

test("the reply check still accepts every finance rule, told or not", () => {
  const widget = [
    {
      version: "1.0",
      createSurface: { surfaceId: "W1", catalogId: buildingBlocksId },
    },
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "W1",
        components: [
          {
            id: "root",
            component: "Widget",
            title: "A spread",
            children: ["spread"],
          },
          {
            id: "spread",
            component: "BlockStacks",
            lowest: 0,
            highest: 10,
            stacks: [
              {
                label: "This year",
                total: { "@call": "madeUpSpread", args: { amounts: [5, 3] } },
                blocks: [{ label: "Spread", amount: 2, tone: "grey" }],
              },
            ],
          },
        ],
      },
    },
  ];

  expect(
    checkReply(`<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`).failed,
  ).toBeUndefined();
});

test("measured afresh with every block in a folder of its own, the text is the one each Lesson 1 turn is sent", async () => {
  expect(await lessonOneToldWith(registeredBlocks)).toBe(
    describeBuildingBlocks(lessonOne()).length,
  );
});

test("the text sent with each Lesson 1 turn, apart from the blocks in folders of their own, grows no further than its size today and a small margin", async () => {
  expect(
    await lessonOneToldWith([]),
    "A finance rule only some Lessons use is told only to the Lessons whose Plans name it in their tables. Tell a new rule only to the turns whose Plans name it.",
  ).toBeLessThanOrEqual(lessonOneToday + smallMargin);
});

describe.each(registeredBlocks.map((block) => [block.api.name, block]))(
  "%s",
  (_, block) => {
    test(`adds no more than ${mostOneBlockAdds} characters to the text each turn is sent`, async () => {
      const adds =
        (await lessonOneToldWith([block])) - (await lessonOneToldWith([]));

      expect(
        adds,
        "Every turn is sent each block's schema and usage: shorten their descriptions.",
      ).toBeLessThanOrEqual(mostOneBlockAdds);
    });
  },
);
