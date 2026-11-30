import type { ReactCatalogComponent } from "@a2ui/react";
import {
  ComponentContext,
  GenericBinder,
  MessageProcessor,
} from "@a2ui/web_core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  branchesOf,
  type OutcomeTree,
  OutcomeTreeApi,
} from "@/widgets/blocks/outcome-tree/api";
import { outcomeTreeSample } from "@/widgets/blocks/outcome-tree/sample";
import { OutcomeTreeDrawing } from "@/widgets/blocks/outcome-tree/view";
import { buildingBlockViews } from "@/widgets/building-block-views";
import { sampleWidget } from "@/widgets/building-blocks";
import { checkReply } from "@/widgets/widget-reply";

// The figures are those of the Statistics for Finance Lesson's station
// permit: the town grants it (60%) or refuses it, then a good year (50%) or
// a bad one, each end net of the 500 fee. Our own edge case: a permit the
// town is sure to grant, so the refused branch still stands, at a chance of 0.

/** The sample's tree, as its properties: what the schema reads. */
function sampleTree() {
  const piece = outcomeTreeSample.components.find(
    ({ component }) => component === "OutcomeTree",
  );
  const {
    id: _id,
    component: _component,
    ...tree
  } = structuredClone(piece ?? {});
  return tree as Record<string, unknown> & {
    branches: (Record<string, unknown> & {
      branches?: Record<string, unknown>[];
    })[];
  };
}

const reads = (tree: unknown) => OutcomeTreeApi.schema.safeParse(tree);

/** A reply carrying a Widget, after some words. */
const replyBuilding = (widget: unknown[]) =>
  `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

/** The sample Widget with its tree changed. */
function sampleWith(change: (tree: ReturnType<typeof sampleTree>) => void) {
  const components = structuredClone(outcomeTreeSample.components);
  const tree = components.find(({ id }) => id === "plan");
  if (tree) change(tree as ReturnType<typeof sampleTree>);
  return sampleWidget({ ...outcomeTreeSample, components });
}

const money = { decimals: 0, percent: false };

/** A tree as the schema reads it, from the root's branches. */
const treeOf = (
  branches: unknown[],
  more: Record<string, unknown> = {},
): OutcomeTree =>
  OutcomeTreeApi.schema.parse({
    label: "The permit",
    shownAs: money,
    branches,
    ...more,
  });

const end = (label: string, chance: unknown, amount: unknown) => ({
  label,
  chance,
  amount,
});

/** An amount the Student sets, by its name in the data model. */
const path = (name: string) => ({ "@path": `/${name}` });

/** A finance rule's call. */
const call = (rule: string, ...amounts: unknown[]) => ({
  "@call": rule,
  args: { amounts },
});

/** What the check finds wrong with a tree, as the "plan" piece. */
const checked = (branches: unknown[], more: Record<string, unknown> = {}) =>
  OutcomeTreeApi.check("plan", treeOf(branches, more));

describe("the schema", () => {
  test("takes the sample's tree: two levels, a figure where it splits, amounts below zero and long names", () => {
    expect(reads(sampleTree()).success).toBe(true);
  });

  const { label: _label, ...unlabelled } = sampleTree();
  const { shownAs: _shownAs, ...unwritten } = sampleTree();

  /** A tree three levels deep, every split in two, with the ends given. */
  const deep = (ends: unknown[]) => ({
    ...sampleTree(),
    branches: [
      {
        label: "Phase 1 passes",
        chance: 60,
        branches: [
          {
            label: "Phase 2 passes",
            chance: 40,
            branches: ends,
          },
          end("Phase 2 fails", 60, -20),
        ],
      },
      end("Phase 1 fails", 40, -10),
    ],
  });

  test("takes a tree written out three levels deep", () => {
    expect(
      reads(deep([end("Approved", 70, 500), end("Phase 3 fails", 30, -50)]))
        .success,
    ).toBe(true);
  });

  test.each<[string, unknown]>([
    [
      "a root with one branch",
      { ...sampleTree(), branches: sampleTree().branches.slice(0, 1) },
    ],
    [
      "a root with five branches",
      {
        ...sampleTree(),
        branches: Array.from({ length: 5 }, (_, at) =>
          end(`Outcome ${at + 1}`, 20, at),
        ),
      },
    ],
    [
      "a fourth level",
      deep([
        {
          label: "Approved",
          chance: 70,
          amount: 500,
          branches: [end("Sells well", 50, 900), end("Sells badly", 50, 100)],
        },
        end("Phase 3 fails", 30, -50),
      ]),
    ],
    [
      "an end three levels down without its amount",
      deep([{ label: "Approved", chance: 70 }, end("Phase 3 fails", 30, -50)]),
    ],
    [
      "a choice two levels down",
      {
        ...sampleTree(),
        branches: [
          {
            ...sampleTree().branches[0],
            branches: [
              {
                label: "Open the cart",
                chance: 50,
                chooses: true,
                branches: [end("Big", 50, 1), end("Small", 50, 2)],
              },
              end("Stay shut", 50, 0),
            ],
          },
          sampleTree().branches[1],
        ],
      },
    ],
    ["a tree with no name", unlabelled],
    ["a tree of spaces alone", { ...sampleTree(), label: "   " }],
    ["a tree that does not say how its amounts are written", unwritten],
    [
      "a branch with an empty name",
      {
        ...sampleTree(),
        branches: [{ ...sampleTree().branches[0], label: " " }],
      },
    ],
    ["a figure with no name", { ...sampleTree(), figure: { amount: 1 } }],
    [
      "a figure with no amount",
      { ...sampleTree(), figure: { label: "Worth" } },
    ],
    ["an empty note", { ...sampleTree(), note: "" }],
    ["a property trees do not have", { ...sampleTree(), title: "Hi" }],
    [
      "a branch with a property branches do not have",
      {
        ...sampleTree(),
        branches: [
          { ...sampleTree().branches[0], tone: "royal" },
          sampleTree().branches[1],
        ],
      },
    ],
  ])("refuses %s", (_, tree) => {
    expect(reads(tree).success).toBe(false);
  });
});

/** A branch from chance that splits in two, up or down. */
const upOrDown = (label: string, chance: unknown, splits: number): unknown => ({
  label,
  chance,
  ...(splits > 0
    ? {
        branches: [
          upOrDown(`${label} up`, 50, splits - 1),
          upOrDown(`${label} down`, 50, splits - 1),
        ],
      }
    : { amount: label.length }),
});

/** A tree of two branches from the root, each splitting so many times more. */
const priceTree = (splits: number, more: Record<string, unknown> = {}) =>
  treeOf([upOrDown("Up", 50, splits), upOrDown("Down", 50, splits)], more);

test.each([
  [0, 2, 3],
  [1, 6, 5],
  [2, 14, 9],
])(
  "an OutcomeTree whose branches split %i more times, each name a line, has %i branches and takes %i rows of the Widget pane",
  (splits, count, taken) => {
    const tree = priceTree(splits);
    expect(branchesOf(tree)).toHaveLength(count);
    expect(OutcomeTreeApi.rows(tree)).toBe(taken);
  },
);

test("the sample's tree, its names wrapping in a narrow pane, takes six rows of the Widget pane, which leaves room for its two sliders", () => {
  expect(OutcomeTreeApi.rows(OutcomeTreeApi.schema.parse(sampleTree()))).toBe(
    6,
  );
});

/** A name of sixty characters, beginning with these words. */
const sixty = (words: string) => `${words} `.padEnd(60, "and so on ").trim();

/**
 * A drug through its approval phases, six branches three levels deep, each
 * named in sixty characters, with a note as long: the most such branches the
 * Widget pane holds.
 */
const longNamedTree = (more: unknown[] = []) =>
  treeOf(
    [
      {
        label: sixty("Phase 1 passes"),
        chance: 70,
        branches: [
          {
            label: sixty("Phase 2 passes"),
            chance: 40,
            branches: [
              end(sixty("Approved after phase 3"), 60, 5000000),
              end(sixty("Phase 3 fails"), 40, -800000),
            ],
          },
          end(sixty("Phase 2 fails"), 60, -300000),
        ],
      },
      end(sixty("Phase 1 fails"), 30, -100000),
      ...more,
    ],
    {
      label: sixty("A drug through its approval phases"),
      note: sixty("Each end is"),
    },
  );

test("names too long for a line in a narrow pane take more rows: six branches named in sixty characters fill the pane, and a seventh is one too many", () => {
  expect(OutcomeTreeApi.rows(longNamedTree())).toBe(10);
  expect(
    OutcomeTreeApi.rows(
      longNamedTree([end(sixty("Phase 1 is never run"), 0, 0)]),
    ),
  ).toBeGreaterThan(10);
});

describe("the check", () => {
  test("passes the sample's tree", () => {
    expect(
      OutcomeTreeApi.check("plan", OutcomeTreeApi.schema.parse(sampleTree())),
    ).toEqual([]);
  });

  test("passes our own edge case: a branch with a chance of 0 still stands", () => {
    expect(
      checked([
        end("The town grants the permit", 100, 2500),
        end("The town refuses the permit", 0, -500),
      ]),
    ).toEqual([]);
  });

  test("passes chances written to a tenth that come within half a point of 100", () => {
    expect(
      checked([
        end("All 600 saved", 33.3, 600),
        end("Some saved", 33.3, 300),
        end("None saved", 33.3, 0),
      ]),
    ).toEqual([]);
  });

  test("passes counts out of 1,000 for updating a belief, each a branch's amount beside its chance", () => {
    expect(
      checked([
        {
          label: "Has it",
          chance: 1,
          amount: 10,
          branches: [
            end("Tests positive", 90, 9),
            end("Tests negative", 10, 1),
          ],
        },
        {
          label: "Does not have it",
          chance: 99,
          amount: 990,
          branches: [
            end("Tests positive", 9, 89),
            end("Tests negative", 91, 901),
          ],
        },
      ]),
    ).toEqual([]);
  });

  test("refuses an end with no amount, telling the model to give it one or split it", () => {
    expect(
      checked([
        { label: "A good year", chance: 50 },
        end("A bad year", 50, -3000),
      ]),
    ).toEqual([
      'The OutcomeTree "plan" has neither an amount nor branches for "A good year": give an end what it pays, or split it into two to four branches.',
    ]);
  });

  test("refuses a branch from chance with no chance, and a fixed chance outside 0 to 100", () => {
    expect(
      checked([
        { label: "A good year", amount: 9000 },
        end("A bad year", 120, -3000),
      ]),
    ).toEqual([
      'The OutcomeTree "plan" has no chance for the branch "A good year" from the root: give every branch from chance its chance, in points.',
      'The OutcomeTree "plan" gives the branch "A bad year" from the root a chance of 120: a chance is in points, from 0 to 100.',
    ]);
  });

  test("refuses fixed chances that do not add to 100, such as one chance in three written as 1, naming the split", () => {
    expect(
      checked([
        {
          label: "Plan B",
          chance: 100,
          branches: [end("All 600 saved", 1, 600), end("None saved", 2, 0)],
        },
        end("Plan A", 0, 200),
      ]),
    ).toEqual([
      'The OutcomeTree "plan" has fixed chances after "Plan B" that do not add to 100: give the last its chance as subtract(100, the others).',
    ]);
  });

  test("refuses chances written as parts of one, telling the model that chances are in points rather than to subtract one from 100", () => {
    expect(
      checked([end("A good year", 0.6, 9000), end("A bad year", 0.4, -3000)]),
    ).toEqual([
      'The OutcomeTree "plan" has chances from the root that add to 1, not 100: chances are in points, 60 for 60%, not 0.6.',
    ]);
  });

  test("refuses counts out of 1,000 written as chances, telling the model to give a count as an amount", () => {
    expect(
      checked([end("Has it", 10, 10), end("Does not have it", 990, 990)]),
    ).toEqual([
      'The OutcomeTree "plan" gives the branch "Does not have it" from the root a chance of 990: a chance is in points, from 0 to 100.',
      'The OutcomeTree "plan" has chances from the root that do not add to 100: give a count out of 1,000 as a branch\'s amount, beside its chance in points.',
    ]);
  });

  test.each<[string, unknown, unknown]>([
    ["one the Student sets beside one fixed", path("good"), 50],
    ["two the Student sets", path("good"), path("bad")],
  ])(
    "refuses chances from one split that add to 100 at one setting at most, %s, telling the model to work out the last",
    (_, good, bad) => {
      expect(
        checked([
          end("A good year", good, 9000),
          end("A bad year", bad, -3000),
        ]),
      ).toEqual([
        'The OutcomeTree "plan" has chances from the root that the Student sets, with none worked out from the others, so they add to 100 at one setting at most: give the last its chance as subtract(100, the others).',
      ]);
    },
  );

  test("passes chances the Student sets where the last is worked out from the others, leaving to the drawing the settings where they cannot add to 100", () => {
    expect(
      checked([
        end("Boom", path("boom"), 16000),
        end("Steady", path("steady"), 10500),
        end("Rival", call("subtract", 100, path("boom"), path("steady")), 3000),
      ]),
    ).toEqual([]);
  });

  test("refuses a chance on a branch of a choice, and a branch of a choice that splits with no amount of its own", () => {
    expect(
      checked(
        [
          {
            label: "Open the second cart",
            chance: 50,
            branches: [
              end("A good year", 50, 8500),
              end("A bad year", 50, -3500),
            ],
          },
          { label: "Don't open", chance: 50, amount: -500 },
        ],
        { chooses: true },
      ),
    ).toEqual([
      'The OutcomeTree "plan" gives a chance to 2 branches of the choice from the root: a choice\'s branches have no chance, so leave it out.',
      'The OutcomeTree "plan" has no amount for "Open the second cart", a branch of the choice from the root: give each branch of a choice what it is worth, so the Student sees which is larger.',
    ]);
  });

  test("passes the station permit as a decision tree: a choice once the permit comes, rolled back", () => {
    expect(
      checked(
        [
          {
            label: "The town grants the permit",
            chance: 60,
            amount: 2500,
            chooses: true,
            branches: [
              {
                label: "Open the second cart",
                amount: 2500,
                branches: [
                  end("A good year", 50, 8500),
                  end("A bad year", 50, -3500),
                ],
              },
              { label: "Don't open", amount: -500 },
            ],
          },
          end("The town refuses the permit", 40, -500),
        ],
        { figure: { label: "Worth applying for, today", amount: 1300 } },
      ),
    ).toEqual([]);
  });

  test("refuses a figure fixed beside a chance the Student moves, since it would be wrong once moved", () => {
    expect(
      checked(
        [
          end("A good year", { "@path": "/good" }, 9000),
          end(
            "A bad year",
            {
              "@call": "subtract",
              args: { amounts: [100, { "@path": "/good" }] },
            },
            -3000,
          ),
        ],
        { figure: { label: "Expected extra profit", amount: 3000 } },
      ),
    ).toEqual([
      'The OutcomeTree "plan" has its figure "Expected extra profit" fixed at 3000, though its branches move: work it out by calling finance rules.',
    ]);
  });

  /** A good year's chance, which the Student sets, and a bad year's, worked out. */
  const good = path("good");
  const bad = call("subtract", 100, good);
  /** The year once Maya opens, worked out from the chance of a good one. */
  const theYear = call(
    "add",
    call("percentage", 8500, good),
    call("percentage", -3500, bad),
  );

  test.each<[string, unknown, unknown]>([
    ["a chance after it", good, 8500],
    ["an amount after it", 50, call("subtract", 9000, path("fee"))],
  ])(
    "refuses the figure at a split fixed while %s moves, since it would be wrong once moved",
    (_, chance, amount) => {
      expect(
        checked([
          {
            label: "Granted",
            chance: 60,
            amount: 2500,
            branches: [
              end("Good", chance, amount),
              end("Bad", typeof chance === "number" ? 50 : bad, -3500),
            ],
          },
          end("Refused", 40, -500),
        ]),
      ).toEqual([
        'The OutcomeTree "plan" has the figure at "Granted" fixed at 2500, though what follows it moves: work it out by calling finance rules, a worth from what follows it, a price or a count from the figures before it, or leave it out.',
      ]);
    },
  );

  test("passes the figure at a split fixed where only the chance of reaching it moves, and one worked out where what follows moves", () => {
    expect(
      checked([
        {
          label: "Granted",
          chance: path("granted"),
          amount: theYear,
          branches: [end("Good", good, 8500), end("Bad", bad, -3500)],
        },
        {
          label: "Refused",
          chance: call("subtract", 100, path("granted")),
          amount: 0,
          branches: [end("Wait a year", 50, 0), end("Give up", 50, 0)],
        },
      ]),
    ).toEqual([]);
  });

  /** The station permit as a decision tree, with these figures at the square. */
  const decision = (open: unknown, square: unknown) =>
    checked([
      {
        label: "Granted",
        chance: 60,
        amount: square,
        chooses: true,
        branches: [
          {
            label: "Open",
            amount: open,
            branches: [end("Good", good, 8500), end("Bad", bad, -3500)],
          },
          { label: "Don't open", amount: -500 },
        ],
      },
      end("Refused", 40, -500),
    ]);

  test("refuses a choice's figure fixed while a branch's amount moves, telling the model how to work out the larger", () => {
    expect(decision(theYear, 2500)).toEqual([
      'The OutcomeTree "plan" has the figure at "Granted" fixed at 2500, though what follows it moves: work out a choice\'s figure as its larger branch\'s amount, subtract(add(a, b), smaller(a, b)), or leave it out.',
    ]);
    const larger = call(
      "subtract",
      call("add", theYear, -500),
      call("smaller", theYear, -500),
    );
    expect(decision(theYear, larger)).toEqual([]);
  });

  test("refuses a choice's fixed figure that is not its larger branch's, as an average of them would be, at a split and at the root", () => {
    const openOrNot = [
      { label: "Open", amount: 2500 },
      { label: "Don't open", amount: -500 },
    ];
    expect(
      checked([
        {
          label: "Granted",
          chance: 60,
          amount: 1000,
          chooses: true,
          branches: openOrNot,
        },
        end("Refused", 40, -500),
      ]),
    ).toEqual([
      'The OutcomeTree "plan" gives the choice after "Granted" the figure 1000, but a choice is worth its larger branch, 2500: give it that, or leave it out.',
    ]);
    expect(
      checked(openOrNot, {
        chooses: true,
        figure: { label: "Best", amount: 1000 },
      }),
    ).toEqual([
      'The OutcomeTree "plan" gives the choice from the root the figure 1000, but a choice is worth its larger branch, 2500: give it that, or leave it out.',
    ]);
  });

  test("refuses chooses at an end", () => {
    expect(
      checked([
        { ...end("A good year", 50, 9000), chooses: true },
        end("A bad year", 50, -3000),
      ]),
    ).toEqual([
      'The OutcomeTree "plan" says whether "A good year" splits by choice, but it does not split: leave chooses out at an end.',
    ]);
  });

  test("refuses two branches of one name from one split, once, since words could not point at either", () => {
    expect(
      checked([end("A good year", 50, 9000), end(" A good year ", 50, 0)]),
    ).toEqual([
      'The OutcomeTree "plan" has more than one figure the words "A good year" would point at: name each branch from one split differently, and the tree\'s figure apart from its branches and their chances.',
    ]);
  });

  test("refuses a figure named as a branch is, however it is capitalised", () => {
    expect(
      checked([end("A good year", 50, 9000), end("A bad year", 50, -3000)], {
        figure: { label: "a good year", amount: 3000 },
      }),
    ).toHaveLength(1);
  });

  test("refuses a name that is another branch's path, or another's words for its chance", () => {
    expect(
      checked([
        {
          label: "Rain",
          chance: 50,
          branches: [end("Busy", 50, 1), end("Quiet", 50, 0)],
        },
        end("Rain, Busy", 25, 2),
        end("Quiet, chance", 25, 3),
      ]),
    ).toEqual([
      'The OutcomeTree "plan" has more than one figure the words "Rain, Busy" would point at: name each branch from one split differently, and the tree\'s figure apart from its branches and their chances.',
      'The OutcomeTree "plan" has more than one figure the words "Quiet, chance" would point at: name each branch from one split differently, and the tree\'s figure apart from its branches and their chances.',
    ]);
  });

  test("passes one name after two splits: rain or shine, then busy or quiet, each pointed at by its path", () => {
    const weather = [
      {
        label: "Rain",
        chance: 25,
        branches: [end("Busy", 20, 80), end("Quiet", 80, 40)],
      },
      {
        label: "Shine",
        chance: 75,
        branches: [end("Busy", 70, 180), end("Quiet", 30, 120)],
      },
    ];
    expect(checked(weather)).toEqual([]);
    expect(branchesOf(treeOf(weather)).map(({ names }) => names)).toEqual([
      ["Rain"],
      ["Rain, Busy"],
      ["Rain, Quiet"],
      ["Shine"],
      ["Shine, Busy"],
      ["Shine, Quiet"],
    ]);
  });

  test("lets words point at a branch two levels down by its own name where no other branch has it", () => {
    expect(
      branchesOf(treeOf(sampleTree().branches)).map(({ names }) => names),
    ).toEqual([
      ["The town grants the permit"],
      [
        "The town grants the permit, A good year: commuters flock to the station",
        "A good year: commuters flock to the station",
      ],
      [
        "The town grants the permit, A bad year: a rival opens nearby",
        "A bad year: a rival opens nearby",
      ],
      ["The town refuses the permit"],
    ]);
  });

  test("refuses a tree of more than fourteen branches, which no pane could hold", () => {
    const four = (name: string) =>
      Array.from({ length: 4 }, (_, at) => end(`${name} ${at}`, 25, at));
    expect(
      checked([
        { label: "Up", chance: 50, branches: four("Up") },
        { label: "Down", chance: 25, branches: four("Down") },
        { label: "Flat", chance: 25, branches: four("Flat") },
      ]),
    ).toEqual([
      'The OutcomeTree "plan" has 15 branches in all: give it at most 14, so it fits the Widget pane.',
    ]);
  });

  test("refuses a written-out working at a choice, or where a branch from the root has no amount", () => {
    expect(
      checked(
        [
          { label: "Open", amount: 2500 },
          { label: "Don't open", amount: -500 },
        ],
        {
          chooses: true,
          figure: { label: "Best", amount: 2500, writtenOut: true },
        },
      ),
    ).toEqual([
      'The OutcomeTree "plan" writes out its figure\'s working, but its root is a choice: write out only an expected value, with writtenOut left out at a choice.',
    ]);
    expect(
      checked(
        [
          {
            label: "Granted",
            chance: 60,
            branches: [end("Good", 50, 8500), end("Bad", 50, -3500)],
          },
          end("Refused", 40, -500),
        ],
        { figure: { label: "Worth", amount: 1300, writtenOut: true } },
      ),
    ).toEqual([
      'The OutcomeTree "plan" writes out its figure\'s working, but a branch from the root has no amount: give each its amount, or leave writtenOut out.',
    ]);
  });

  test("refuses a written-out working where the figure, fixed as every chance and amount from the root is, is not their sum, so the Student never reads a false sum", () => {
    const year = (figure: number) =>
      checked([end("A good year", 50, 9000), end("A bad year", 50, -3000)], {
        figure: {
          label: "Expected extra profit",
          amount: figure,
          writtenOut: true,
        },
      });
    expect(year(5000)).toEqual([
      "The OutcomeTree \"plan\" writes out its figure's working, but its figure, 5000, is not the root's chances times their amounts, added up, 3000: correct the figure, or leave writtenOut out.",
    ]);
    expect(year(3000)).toEqual([]);
  });
});

describe("in a reply", () => {
  test("the sample passes the Widget check", () => {
    const widget = sampleWidget(outcomeTreeSample);
    const { failed, built } = checkReply(replyBuilding(widget));

    expect(failed).toBeUndefined();
    expect(built).toEqual([
      {
        surfaceId: "W1",
        messages: widget,
        amounts: { granted: 60, goodYear: 50 },
      },
    ]);
  });

  test("a tree with two branches of one name fails the Widget check, and the reason names it", () => {
    const twice = sampleWith((tree) => {
      tree.branches[1].label = "The town grants the permit";
    });

    expect(checkReply(replyBuilding(twice)).failed).toBe(
      'The OutcomeTree "plan" has more than one figure the words "The town grants the permit" would point at: name each branch from one split differently, and the tree\'s figure apart from its branches and their chances.',
    );
  });

  test("a tree's rows count towards the Widget pane: fourteen branches and a note of two lines fill it, and a slider beside them is one too many", () => {
    const [, , upChance] = outcomeTreeSample.components;
    /** A Widget of a share price two steps on, with these sliders. */
    const twoSteps = (sliders: Record<string, unknown>[]) =>
      sampleWidget({
        components: [
          {
            id: "root",
            component: "Widget",
            title: "Two steps on",
            children: ["price", ...sliders.map(({ id }) => id)],
          },
          {
            id: "price",
            component: "OutcomeTree",
            ...priceTree(2, {
              note: "Each step the price goes up by a fifth or down by a sixth, with no dividend paid.",
            }),
          },
          ...sliders,
        ],
        startsAt: sliders.length > 0 ? { granted: 60 } : {},
        words: "",
      });

    expect(checkReply(replyBuilding(twoSteps([]))).failed).toBeUndefined();
    expect(checkReply(replyBuilding(twoSteps([upChance]))).failed).toBe(
      "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
    );
  });
});

/** The tree drawn with these figures, as the Student's browser is sent it. */
const drawing = (tree: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(OutcomeTreeDrawing, {
      label: "The permit",
      shownAs: money,
      ...tree,
    } as OutcomeTree),
  );

/** Each place across the scale a drawing puts its bars, as left and width. */
const bars = (html: string) =>
  [
    ...html.matchAll(/data-pays=""[^>]*style="left:([^;]+);width:([^"]+)"/g),
  ].map(([, left, width]) => ({ left, width }));

const refused = "no figure: its finance rule refused these amounts";

describe("the drawing", () => {
  test("draws what an end pays as a bar from zero, below zero to its left and hatched as a loss", () => {
    const html = drawing({
      branches: [end("A good year", 50, 9000), end("A bad year", 50, -3000)],
    });

    expect(bars(html)).toEqual([
      { left: "25%", width: "75%" },
      { left: "0%", width: "25%" },
    ]);
    expect(html).toMatch(/data-pays="" class="[^"]*loss-bar/);
    expect(html).toContain("−3,000");
  });

  test("writes a dash where a rule refused an amount or a chance, says so to a screen reader, and draws no bar for it", () => {
    const html = drawing({
      figure: { label: "Expected extra profit", amount: undefined },
      branches: [
        end("A good year", undefined, 9000),
        end("A bad year", 50, undefined),
      ],
    });

    expect(html.match(new RegExp(refused, "g"))).toHaveLength(6);
    expect(bars(html)).toEqual([{ left: "0%", width: "100%" }]);
    expect(html).not.toContain("data-worth");
    // A refused chance leaves nothing to add up, so no note says they fall short.
    expect(html).not.toContain("do not add to 100%");
  });

  test.each([
    ["all the same, at zero", 0, 0],
    ["all refused", undefined, undefined],
  ])(
    "draws no bar and no scale where the amounts are %s, and nothing that is not a number",
    (_, first, second) => {
      const html = drawing({
        figure: { label: "Worth", amount: first },
        branches: [end("Up", 50, first), end("Down", 50, second)],
      });

      expect(bars(html)).toEqual([]);
      expect(html).not.toContain("data-zero");
      expect(html).not.toMatch(/NaN|Infinity/);
    },
  );

  test("draws equal bars where every end pays the same above zero", () => {
    expect(
      bars(drawing({ branches: [end("Up", 50, 500), end("Down", 50, 500)] })),
    ).toEqual([
      { left: "0%", width: "100%" },
      { left: "0%", width: "100%" },
    ]);
  });

  test("says beneath a split where its chances do not add to 100, and then writes out no working", () => {
    const html = drawing({
      figure: { label: "Worth", amount: 1300, writtenOut: true },
      branches: [
        {
          label: "Granted",
          chance: 60,
          amount: 2500,
          branches: [end("Good", 60, 8500), end("Bad", 50, -3500)],
        },
        end("Refused", 30, -500),
      ],
    });

    expect(html).toContain("The chances from the root do not add to 100%.");
    expect(html).toContain("The chances after Granted do not add to 100%.");
    expect(html).not.toContain(" × ");
  });

  test("says beneath a split where a chance falls below 0%, as a chance worked out from two the Student sets can, and then writes out no working", () => {
    const html = drawing({
      figure: { label: "Expected profit", amount: 9000, writtenOut: true },
      branches: [
        end("Boom", 60, 16000),
        end("Steady", -20, 10500),
        end("Rival", 60, 3000),
      ],
    });

    expect(html).toContain(
      "The chances from the root are not each from 0% to 100%.",
    );
    expect(html).not.toContain("do not add to 100%");
    expect(html).not.toContain(" × ");
    expect(html).toContain("<td>−20%</td>");
  });

  test("writes a dash for an end whose amount is missing altogether, as for one its rule refused", () => {
    const html = drawing({
      branches: [
        end("A good year", 50, 9000),
        { label: "A bad year", chance: 50 },
      ],
    });

    expect(html.match(new RegExp(refused, "g"))).toHaveLength(2);
  });

  test("writes out the figure's working as the root's chances times their amounts, added up", () => {
    const html = drawing({
      figure: {
        label: "Expected extra profit",
        amount: 3000,
        writtenOut: true,
      },
      branches: [end("A good year", 50, 9000), end("A bad year", 50, -3000)],
    });

    // Words about the figure light its working with it.
    expect(html).toContain(
      '<span data-amount="" class="amount">50% × 9,000 + 50% × (−3,000) = 3,000</span>',
    );
  });

  test("writes out a working only where its terms come to the figure, as written, so it never shows a false sum", () => {
    const working = (figure: number, good: number) =>
      drawing({
        figure: { label: "Expected", amount: figure, writtenOut: true },
        branches: [end("Good", 100 / 3, good), end("Bad", 200 / 3, 0)],
      });

    expect(working(5000, 9000)).not.toContain(" × ");
    expect(working(3000, 9000)).toContain("33.3% × 9,000 + 66.7% × 0 = 3,000");
    // Within the last place the figure is written with, it is the sum.
    expect(working(3000, 9001)).toContain(" × ");
    expect(working(3000, 9002)).not.toContain(" × ");
  });

  test("greys the branch a choice sets aside, the smaller, and tells a screen reader which is taken", () => {
    const html = drawing({
      branches: [
        {
          label: "Granted",
          chance: 60,
          amount: 2500,
          chooses: true,
          branches: [
            { label: "Open", amount: 2500 },
            { label: "Don't open", amount: -500 },
          ],
        },
        end("Refused", 40, -500),
      ],
    });

    expect(html.match(/data-set-aside="true"/g)).toHaveLength(1);
    expect(html).toContain("a choice, taken");
    expect(html).toContain("a choice, set aside");
    expect(html).toContain('data-shape="choice"');
    // Its bar is greyed too: a loss hatched in grey, not in a loss's colour.
    expect(html.match(/data-pays="" class="[^"]*loss-bar[^"]*"/g)).toEqual([
      expect.stringContaining("[--loss:var(--tone-grey)]"),
      expect.not.stringContaining("--tone-grey"),
    ]);
  });

  test("sets aside neither branch of a choice whose figure is neither branch's amount, as when its branches move and its figure does not", () => {
    const html = drawing({
      branches: [
        {
          label: "Granted",
          chance: 60,
          amount: 2500,
          chooses: true,
          branches: [
            {
              label: "Open",
              amount: 6100,
              branches: [end("Good", 80, 8500), end("Bad", 20, -3500)],
            },
            { label: "Don't open", amount: -500 },
          ],
        },
        end("Refused", 40, -500),
      ],
    });

    expect(html).not.toMatch(/data-set-aside="/);
    expect(html).not.toContain("a choice, set aside");
    expect(html.match(/<td>a choice<\/td>/g)).toHaveLength(2);
  });

  test("reads every branch to a screen reader by the names along its path, three levels deep", () => {
    const html = drawing({
      branches: [
        {
          label: "Phase 1 passes",
          chance: 60,
          branches: [
            {
              label: "Phase 2 passes",
              chance: 40,
              branches: [
                end("Approved", 70, 500),
                end("Phase 3 fails", 30, -50),
              ],
            },
            end("Phase 2 fails", 60, -20),
          ],
        },
        end("Phase 1 fails", 40, -10),
      ],
    });

    expect(html).toContain(
      '<th scope="row">Phase 1 passes, then Phase 2 passes, then Approved</th><td>70%</td><td>500</td>',
    );
  });

  test("writes a chance with a tenth only where it has one", () => {
    const html = drawing({
      branches: [
        end("One in three", 100 / 3, 600),
        end("Two in three", 200 / 3, 0),
      ],
    });

    expect(html).toContain("<td>33.3%</td>");
    expect(html).toContain("<td>66.7%</td>");
  });
});

describe("through A2UI's binder, as the Student's browser draws it", () => {
  /**
   * The sample's tree as A2UI binds it, its figure at the town's permit
   * changed, and the Student's amounts, which the binder follows.
   */
  function bound(granted: (branch: Record<string, unknown>) => void) {
    const components = structuredClone(outcomeTreeSample.components);
    const tree = components.find(({ id }) => id === "plan") as {
      branches: Record<string, unknown>[];
    };
    granted(tree.branches[0]);
    const renderer = new MessageProcessor<ReactCatalogComponent>([
      buildingBlockViews,
    ]);
    renderer.processMessages(
      sampleWidget({ ...outcomeTreeSample, components }),
    );
    const surface = renderer.model.surfacesMap.values().next().value;
    if (!surface) throw new Error("The sample draws no Widget");
    const binder = new GenericBinder(
      new ComponentContext(surface, "plan"),
      OutcomeTreeApi.schema,
    );
    // A2UI keeps a binding's figures up to date while something reads them.
    binder.subscribe(() => {});
    return {
      props: () => binder.snapshot as OutcomeTree,
      set: (amount: string, value: number) =>
        surface.dataModel.set(`/${amount}`, value),
    };
  }

  const grantedRow = (html: string) =>
    html.match(
      /<th scope="row">The town grants the permit<\/th>(.*?)<\/tr>/,
    )?.[1];

  test("a figure at a split its finance rule refuses is kept, with nothing in it, so it is written as a dash and a screen reader is told why", () => {
    const { props } = bound((branch) => {
      branch.amount = {
        "@call": "presentValue",
        args: { amounts: [2500, -1, 5] },
      };
    });
    const [granted] = props().branches;
    expect(Object.hasOwn(granted, "amount")).toBe(true);
    expect(granted.amount).toBeUndefined();

    const html = renderToStaticMarkup(
      createElement(OutcomeTreeDrawing, props()),
    );
    expect(grantedRow(html)).toBe(
      `<td>60%</td><td><span aria-hidden="true">—</span><span class="sr-only">${refused}</span></td>`,
    );
    // Its line writes the dash too, with no mark on the scale: the root's
    // figure has the only one.
    expect(html.match(new RegExp(refused, "g"))).toHaveLength(2);
    expect(html.match(/data-worth=""/g)).toHaveLength(1);
  });

  test("a split given no figure shows none, with no dash", () => {
    const { props } = bound((branch) => {
      delete branch.amount;
    });
    const html = renderToStaticMarkup(
      createElement(OutcomeTreeDrawing, props()),
    );

    expect(grantedRow(html)).toBe("<td>60%</td><td></td>");
    expect(html).not.toContain(refused);
  });

  test("the figures follow the amounts the Student sets while the tree is on screen", () => {
    const { props, set } = bound(() => {});
    set("goodYear", 0);
    const html = renderToStaticMarkup(
      createElement(OutcomeTreeDrawing, props()),
    );

    expect(props().figure?.amount).toBe(-2300);
    expect(grantedRow(html)).toBe("<td>60%</td><td>−3,500</td>");
  });
});
