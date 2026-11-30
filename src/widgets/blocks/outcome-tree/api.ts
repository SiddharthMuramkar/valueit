// OutcomeTree: a tree of outcomes, as the server and the model know it. From
// its root, two to four branches, each with what happens, its chance and either
// what it pays or two to four branches of its own, written out to three levels
// deep. A branch that splits may carry a figure too: its worth rolled back, a
// price at that step, or a count, worked out wherever what follows it moves. A
// split can be a choice rather than chance: its branches carry no chance, and
// its figure is the larger of theirs. The tree may carry one figure of its
// own, worked out: its expected value, or an option's value. Chances are
// always in points; counts out of 1,000 are amounts beside them, never
// chances, so one tree never reads its branches two ways. A price tree's price
// today, and the 1,000 a count starts from, go in its label.

import { z } from "zod";
import { amountNamed } from "../../words-about-amounts";
import { amount, type BlockApi, type ShownAs, shownAs } from "../shared-schema";

const name = z.string().trim().min(1);

/**
 * An amount, with a few words of its own for the model. A2UI sends a schema
 * described `REF:<definition>|<words>` as a reference to that definition with
 * those words, and so this amount as one to its own DynamicNumber: written
 * out in full at every level of the tree, each amount would cost every turn
 * several times as much. A2UI's `dynamicNumber` means to do this, but in
 * web_core 0.16.1 it writes "${description}" in place of the words.
 */
const dynamicNumber = (words: string) =>
  amount.describe(`REF:#/$defs/DynamicNumber|${words}`);

/** A branch three levels down, the deepest the tree goes: an end. */
const end = z
  .object({
    label: name,
    chance: dynamicNumber("Its chance.").optional(),
    amount: dynamicNumber("What it pays."),
  })
  .strict();

/** A branch two levels down: an end, or a split into ends. */
const second = z
  .object({
    label: name,
    chance: dynamicNumber("Its chance.").optional(),
    amount: dynamicNumber("What it pays, or the figure there.").optional(),
    branches: z.array(end).min(2).max(4).optional(),
  })
  .strict();

/** A branch from the root: an end, or a split, by chance or by choice. */
const first = z
  .object({
    label: name.describe("What happens: A bad year: a rival opens nearby."),
    chance: dynamicNumber(
      "In points: 30 is 30%. Those from one split add to 100, the last subtract(100, the others) where they move; none from a choice.",
    ).optional(),
    amount: dynamicNumber(
      "What an end pays. Where it splits, its figure, if any, worked out where what follows moves: its worth rolled back, a price or a count. A choice's is its larger branch's: subtract(add(a, b), smaller(a, b)).",
    ).optional(),
    chooses: z
      .boolean()
      .optional()
      .describe("Whether it splits by choice, a square: no chances."),
    branches: z.array(second).min(2).max(4).optional(),
  })
  .strict();

const schema = z
  .object({
    label: name.describe(
      "What the tree is of, as a short heading: The second cart's year.",
    ),
    shownAs: shownAs.describe("How its amounts are written."),
    figure: z
      .object({
        label: name.describe("Its name: Expected extra profit."),
        amount: dynamicNumber("Worked out, never fixed."),
        writtenOut: z
          .boolean()
          .optional()
          .describe(
            "Whether to write out its working: the root's chances times amounts, added up.",
          ),
      })
      .strict()
      .optional()
      .describe(
        "The tree's own figure, at the root: an expected value, or an option's value.",
      ),
    chooses: z
      .boolean()
      .optional()
      .describe("Whether the root is a choice, a square, not chance."),
    branches: z
      .array(first)
      .min(2)
      .max(4)
      .describe("From the root, top to bottom."),
    note: name
      .optional()
      .describe(
        "A line beneath it: Maya's guess: there are no records for this pitch.",
      ),
  })
  .strict();

export type OutcomeTree = z.infer<typeof schema>;

/** A branch at any level, as the tree is read. */
export type Branch = {
  label: string;
  chance?: unknown;
  amount?: unknown;
  chooses?: boolean;
  branches?: Branch[];
};

/** The words that point at a branch's chance: its own words and this. */
export const chanceWords = ", chance";

/**
 * A branch as it is drawn, top to bottom: where it sits in the tree, and how
 * words point at it.
 */
export type DrawnBranch = Branch & {
  /** Its name and those of the branches before it, from the root. */
  path: string[];
  /** The names along its path, after commas, which always point at it. */
  pointer: string;
  /** Every way words point at it: its pointer, and its name where no other branch has it. */
  names: string[];
  /** 1 for a branch from the root, 3 for the deepest. */
  depth: number;
  /** Whether it is the last branch from its split. */
  last: boolean;
  /** For each split above its own, whether a branch below it comes from it too. */
  goesOn: boolean[];
  /** Whether it comes from a choice rather than from chance. */
  ofChoice: boolean;
  /** The figure at the split it comes from: the tree's own at the root. */
  splitAmount?: unknown;
  /** The branches from the split it comes from, itself among them. */
  splitBranches: Branch[];
};

type Tree = {
  branches: Branch[];
  chooses?: boolean;
  figure?: { amount?: unknown };
};

/** Each branch's name, once for every branch that has it. */
function namesIn(branches: Branch[]): string[] {
  return branches.flatMap(({ label, branches }) => [
    amountNamed(label),
    ...namesIn(branches ?? []),
  ]);
}

/** Every branch of the tree, as drawn: each followed by its own branches. */
export function branchesOf(tree: Tree) {
  const names = namesIn(tree.branches);
  const ownName = (label: string) =>
    names.indexOf(amountNamed(label)) === names.lastIndexOf(amountNamed(label));
  const drawn: DrawnBranch[] = [];
  const walk = (
    branches: Branch[],
    above: { path: string[]; goesOn: boolean[] },
    split: { chooses?: boolean; amount?: unknown },
  ) => {
    branches.forEach((branch, at) => {
      const last = at === branches.length - 1;
      const path = [...above.path, branch.label];
      const pointer = path.join(", ");
      drawn.push({
        ...branch,
        path,
        pointer,
        names:
          path.length > 1 && ownName(branch.label)
            ? [pointer, branch.label]
            : [pointer],
        depth: path.length,
        last,
        goesOn: above.goesOn,
        ofChoice: split.chooses === true,
        splitAmount: split.amount,
        splitBranches: branches,
      });
      if (branch.branches)
        walk(
          branch.branches,
          { path, goesOn: [...above.goesOn, !last] },
          branch,
        );
    });
  };
  walk(
    tree.branches,
    { path: [], goesOn: [] },
    { chooses: tree.chooses, amount: tree.figure?.amount },
  );
  return drawn;
}

/**
 * Whether a split's chances add to the whole: 100 points, give or take half
 * a point, so chances written to a point or a tenth, 33.3 three times, pass.
 */
export const addsToTheWhole = (chances: number[]) =>
  Math.abs(chances.reduce((total, chance) => total + chance, 0) - 100) <= 0.5;

/** The most branches a tree holds, at every level: two from each split, three deep. */
const mostBranches = 14;

/**
 * Whether a figure is these chances times their amounts, added up, to the last
 * place it is written with: whether its working can be written out.
 */
export function isTheirSum(
  terms: { chance: number; amount: number }[],
  figure: number,
  { decimals }: ShownAs,
) {
  const sum = terms.reduce(
    (total, { chance, amount }) => total + (chance * amount) / 100,
    0,
  );
  return Math.abs(sum - figure) <= 0.5 * 10 ** -decimals;
}

// How tall the tree is drawn where its names have the least room: 22rem
// across, where its words are 14px and its scale is hidden, as it is below
// 32rem. A phone's pane, 326px across, writes them at 12px, which takes less.
// Each line of words is 20px, and each line of the tree 8px more. A character
// of a name in Inter at 14px is under 7.5px across on average, and a wrapped
// line's end leaves about four unused. Beneath its title, the Widget pane
// holds ten rows of 54px, each block 6px from the next.

/** The tree's width where its names have the least room, in pixels. */
const narrowest = 352;
/** About the widest a character of a name is drawn, on average, in pixels. */
const characterWidth = 7.5;
/** A branch's chance, as wide as 33.3% in its box, and the gap after it. */
const chanceWidth = 50;
const rowHeight = 54;
const blockGap = 6;

/** How many lines so many characters take across so many pixels, after something so wide. */
const linesOf = (characters: number, across: number, before = 0) =>
  Math.max(
    1,
    Math.ceil(
      (before + characters * characterWidth) / (across - 4 * characterWidth),
    ),
  );

/** A line of the tree: its words, and a little room above and below. */
const treeLine = (lines: number) => 8 + 20 * lines;

/** How tall the tree is drawn where its names have the least room, in pixels. */
function heightOf(tree: OutcomeTree) {
  const { decimals, percent } = tree.shownAs;
  // The widest amount at the right, −1,234,567 with its decimals.
  const amountCharacters =
    10 + (decimals > 0 ? decimals + 1 : 0) + (percent ? 1 : 0);
  const names = narrowest - amountCharacters * characterWidth - 8;
  // A step of 1rem for each split above a branch, and its shape and a gap.
  const nameAt = (depth: number) => names - 16 * depth - 20;

  let height = 20 * linesOf(tree.label.length, narrowest);
  height += treeLine(
    tree.figure ? linesOf(tree.figure.label.length, nameAt(0)) : 1,
  );
  if (tree.figure?.writtenOut && !tree.chooses) {
    // Each term as wide as 33.3% × (−1,234,567), with + between them.
    const terms = tree.branches.length;
    const working =
      terms * (10 + amountCharacters) + (terms - 1) * 3 + 3 + amountCharacters;
    height += treeLine(linesOf(working, narrowest - 20));
  }
  for (const { label, depth, ofChoice } of branchesOf(tree))
    height += treeLine(
      linesOf(label.length, nameAt(depth), ofChoice ? 0 : chanceWidth),
    );
  if (tree.note) height += 4 + 20 * linesOf(tree.note.length, narrowest);
  return height;
}

/**
 * The rows of the Widget pane the tree takes where its names have the least
 * room, so that it fits a narrow pane as well as the smallest screen's: each
 * line of the tree about half a row, and each line a long name wraps onto
 * more.
 */
const rows = (tree: OutcomeTree) =>
  Math.ceil((heightOf(tree) + blockGap) / rowHeight);

/** Whether an amount moves: a path to one the Student sets, or a finance rule's call. */
const moves = (amount: unknown) =>
  amount !== undefined && typeof amount !== "number";

/** Whether an amount is a path to one the Student sets, with no rule's call. */
const isPath = (amount: unknown) =>
  typeof amount === "object" &&
  amount !== null &&
  ("@path" in amount || "path" in amount);

/** Whether any chance or amount after a split moves. */
const movesAfter = (branches: Branch[]): boolean =>
  branches.some(
    ({ chance, amount, branches }) =>
      moves(chance) || moves(amount) || movesAfter(branches ?? []),
  );

/** Whether two figures are one, but for how a computer adds. */
const isOne = (one: number, other: number) =>
  Math.abs(one - other) <= 1e-9 * Math.max(1, Math.abs(other));

/** A sum to a few places, as the model is told it. */
const told = (figure: number, decimals = 3) => Number(figure.toFixed(decimals));

/**
 * What the schema cannot say: an end has an amount; the branches from chance
 * have chances, from 0 to 100 and adding to 100 where all are fixed, with one
 * worked out where the Student sets them, and those from a choice have none
 * but each its amount; no figure at a split, nor the tree's, is fixed beside
 * what follows it that moves, and a choice's is its larger branch's; no two
 * figures are pointed at by the same words; the tree fits the pane; and its
 * working is written out only where it is the root's chances times its
 * amounts.
 */
function check(id: string, tree: OutcomeTree) {
  const it = `The OutcomeTree "${id}"`;
  const drawn = branchesOf(tree);
  const problems: string[] = [];
  if (drawn.length > mostBranches)
    problems.push(
      `${it} has ${drawn.length} branches in all: give it at most ${mostBranches}, so it fits the Widget pane.`,
    );

  const splits = [
    {
      where: "from the root",
      at: undefined,
      chooses: tree.chooses,
      branches: tree.branches,
      figure: tree.figure?.amount,
    },
    ...drawn.flatMap((branch) =>
      branch.branches
        ? [
            {
              where: `after "${branch.pointer}"`,
              at: branch.pointer,
              chooses: branch.chooses,
              branches: branch.branches,
              figure: branch.amount,
            },
          ]
        : [],
    ),
  ];
  for (const { where, at, chooses, branches, figure } of splits) {
    // A figure fixed beside chances or amounts that move would be wrong as
    // soon as the Student moved one.
    if (typeof figure === "number" && movesAfter(branches)) {
      const how = chooses
        ? "work out a choice's figure as its larger branch's amount, subtract(add(a, b), smaller(a, b)), or leave it out"
        : at === undefined
          ? "work it out by calling finance rules"
          : "work it out by calling finance rules, a worth from what follows it, a price or a count from the figures before it, or leave it out";
      problems.push(
        at === undefined
          ? `${it} has its figure "${tree.figure?.label}" fixed at ${figure}, though its branches move: ${how}.`
          : `${it} has the figure at "${at}" fixed at ${figure}, though what follows it moves: ${how}.`,
      );
    }

    if (chooses) {
      const chanced = branches.filter(({ chance }) => chance !== undefined);
      if (chanced.length > 0)
        problems.push(
          `${it} gives a chance to ${chanced.length === 1 ? "a branch" : `${chanced.length} branches`} of the choice ${where}: a choice's branches have no chance, so leave it out.`,
        );
      // An end with no amount is told of below, with every end.
      for (const { label, amount, branches: below } of branches)
        if (amount === undefined && below)
          problems.push(
            `${it} has no amount for "${label}", a branch of the choice ${where}: give each branch of a choice what it is worth, so the Student sees which is larger.`,
          );
      const amounts = branches.map(({ amount }) => amount);
      if (
        typeof figure === "number" &&
        amounts.every((amount) => typeof amount === "number")
      ) {
        const larger = Math.max(...(amounts as number[]));
        if (!isOne(figure, larger))
          problems.push(
            `${it} gives the choice ${where} the figure ${figure}, but a choice is worth its larger branch, ${larger}: give it that, or leave it out.`,
          );
      }
      continue;
    }

    for (const { label, chance } of branches) {
      if (chance === undefined)
        problems.push(
          `${it} has no chance for the branch "${label}" ${where}: give every branch from chance its chance, in points.`,
        );
      else if (typeof chance === "number" && !(chance >= 0 && chance <= 100))
        problems.push(
          `${it} gives the branch "${label}" ${where} a chance of ${chance}: a chance is in points, from 0 to 100.`,
        );
    }
    const chances = branches.map(({ chance }) => chance);
    if (chances.every((chance) => typeof chance === "number")) {
      const fixed = chances as number[];
      if (!addsToTheWhole(fixed))
        problems.push(
          fixed.every((chance) => chance <= 1)
            ? `${it} has chances ${where} that add to ${told(fixed.reduce((total, chance) => total + chance, 0))}, not 100: chances are in points, 60 for 60%, not 0.6.`
            : fixed.some((chance) => chance > 100)
              ? `${it} has chances ${where} that do not add to 100: give a count out of 1,000 as a branch's amount, beside its chance in points.`
              : `${it} has fixed chances ${where} that do not add to 100: give the last its chance as subtract(100, the others).`,
        );
    } else if (
      // Chances the Student sets, with none worked out from the others, add
      // to 100 at one setting at most.
      chances.some(isPath) &&
      chances.every((chance) => typeof chance === "number" || isPath(chance))
    )
      problems.push(
        `${it} has chances ${where} that the Student sets, with none worked out from the others, so they add to 100 at one setting at most: give the last its chance as subtract(100, the others).`,
      );
  }

  for (const branch of drawn) {
    if (!branch.branches && branch.amount === undefined)
      problems.push(
        `${it} has neither an amount nor branches for "${branch.pointer}": give an end what it pays, or split it into two to four branches.`,
      );
    if (branch.chooses !== undefined && !branch.branches)
      problems.push(
        `${it} says whether "${branch.pointer}" splits by choice, but it does not split: leave chooses out at an end.`,
      );
  }

  // Words point at the figure by its name, at a branch by the names along its
  // path or by its own where no other branch has it, and at a branch's chance
  // by either and ", chance". Each must point at one figure.
  const pointedAt = new Map<string, { words: string; at: Set<string> }>();
  const pointing = (words: string, at: string) => {
    const named = amountNamed(words);
    const seen = pointedAt.get(named) ?? { words, at: new Set() };
    seen.at.add(at);
    pointedAt.set(named, seen);
  };
  if (tree.figure) pointing(tree.figure.label, "figure");
  drawn.forEach(({ names }, place) => {
    for (const words of names) {
      pointing(words, `branch ${place}`);
      pointing(words + chanceWords, `chance ${place}`);
    }
  });
  for (const { words, at } of pointedAt.values()) {
    // Two chances pointed at alike are two branches pointed at alike, told once.
    if (at.size < 2 || [...at].every((one) => one.startsWith("chance")))
      continue;
    problems.push(
      `${it} has more than one figure the words "${words}" would point at: name each branch from one split differently, and the tree's figure apart from its branches and their chances.`,
    );
  }

  if (tree.figure?.writtenOut) {
    const { amount: figure } = tree.figure;
    const terms = tree.branches.map(({ chance, amount }) => ({
      chance,
      amount,
    }));
    if (tree.chooses)
      problems.push(
        `${it} writes out its figure's working, but its root is a choice: write out only an expected value, with writtenOut left out at a choice.`,
      );
    else if (terms.some(({ amount }) => amount === undefined))
      problems.push(
        `${it} writes out its figure's working, but a branch from the root has no amount: give each its amount, or leave writtenOut out.`,
      );
    else if (
      typeof figure === "number" &&
      terms.every(
        (term): term is { chance: number; amount: number } =>
          typeof term.chance === "number" && typeof term.amount === "number",
      ) &&
      addsToTheWhole(terms.map(({ chance }) => chance)) &&
      !isTheirSum(terms, figure, tree.shownAs)
    ) {
      const sum = terms.reduce(
        (total, { chance, amount }) => total + (chance * amount) / 100,
        0,
      );
      problems.push(
        `${it} writes out its figure's working, but its figure, ${figure}, is not the root's chances times their amounts, added up, ${told(sum, tree.shownAs.decimals)}: correct the figure, or leave writtenOut out.`,
      );
    }
  }
  return problems;
}

export const OutcomeTreeApi = {
  name: "OutcomeTree",
  allowedParents: ["Widget"],
  schema,
  usage:
    "A tree of outcomes, each branch with its chance and what it pays or its own branches; a choice, a square, is worth its larger branch. Use it for outcomes that hang on chance: an expected value, chances that follow one another, a decision tree rolled back, a price stepping up or down (its price today in the label), counts out of 1,000 as amounts beside their chances. Words point at its figure by its name, and at a branch by its name or, where two share it, by the names from the root, after commas: [a bad year](amount:The town grants the permit, A bad year). Its chance alone adds a comma and chance: [its chance](amount:A bad year, chance).",
  rows,
  rowsNote:
    "An OutcomeTree takes a row, half a row for each branch, and more where names over 15 characters wrap.",
  check,
} satisfies BlockApi<typeof schema>;
