"use client";

// OutcomeTree as the Student sees it: the tree read from its root at the top,
// each branch a line beneath the split it comes from, in Damodaran's three
// shapes: a circle where chance splits, a square where a choice does and a
// triangle at an end. Each line has its chance, its name and its amount; at the right, one
// scale for every amount, with what an end pays as a bar from zero, and the
// figure at a split, the tree's own at the root, as a mark: a worth, never a
// payment. A screen reader reads the same figures as a table. Words about a
// branch light its line, and words about its chance light the chance alone;
// when an amount moves, the figures that changed are marked.

import { createComponentImplementation } from "@a2ui/react";
import type { ReactNode } from "react";
import { roundTo, writeFigure } from "@/lesson-plans/figures";
import { useLinkedAmount } from "../../linked-highlighting";
import type { ShownAs } from "../shared-schema";
import { asFigure, useWhatChanged, WrittenFigure } from "../shared-view";
import {
  addsToTheWhole,
  type Branch,
  branchesOf,
  chanceWords,
  type DrawnBranch,
  isTheirSum,
  type OutcomeTree,
  OutcomeTreeApi,
} from "./api";

type Linked = ReturnType<typeof useLinkedAmount>;

/** The tree's own figure, at its root. */
type Figure = { label: string; amount?: unknown };

/** How a chance is written: a whole percent, or to a tenth where it has one. */
const asChance = (chance: number): ShownAs => ({
  decimals: Number.isInteger(roundTo(chance, 1)) ? 0 : 1,
  percent: true,
});

/** A chance as the Student reads it, a dash where its rule refused it. */
const Chance = ({ value }: { value: unknown }) => {
  const chance = asFigure(value);
  return (
    <WrittenFigure
      value={value}
      shownAs={chance === undefined ? undefined : asChance(chance)}
    />
  );
};

/**
 * Whether a branch shows an amount: an end always does, a dash where its rule
 * refused it, and a split where the tree gives it one. A2UI keeps each
 * property a piece was given, as nothing where a finance rule refused it: an
 * amount given and refused is a dash, one never given, at a split, is not there.
 */
const showsAmount = (branch: Branch) =>
  !branch.branches || Object.hasOwn(branch, "amount");

/** Lit while words point at any of these. */
const either = (...linked: Linked[]) => ({
  "data-amount": "",
  "data-lit": linked.some((one) => one["data-lit"]) || undefined,
  "data-link-lit": linked.some((one) => one["data-link-lit"]) || undefined,
});

/**
 * The one scale every amount is drawn on: from the lowest to the highest of
 * them, zero always among them. Nothing to scale where all are one figure.
 */
function scaleOf(amounts: unknown[]) {
  const figures = [0, ...amounts.flatMap((amount) => asFigure(amount) ?? [])];
  const lowest = Math.min(...figures);
  const highest = Math.max(...figures);
  if (highest === lowest) return undefined;
  /** Where a figure sits across the scale, as a percent of its width. */
  return (figure: number) => ((figure - lowest) / (highest - lowest)) * 100;
}

type Scale = ReturnType<typeof scaleOf>;

/**
 * Below 32rem across the scale gives its room to the names, which would
 * otherwise wrap onto line after line: the amounts are written all the same.
 * The rows the tree takes are counted for the names' least room: at 22rem,
 * where its words grow to 14px with no scale. At 32rem, where the scale
 * shows, they have a little more.
 */
const narrowHides = "@max-[32rem]:hidden";

// Each line of the tree is a step of 1rem for each split above it, then its
// shape, 0.75rem across. Its words stand 0.25rem from its top, 1.25rem a line,
// so the middle of their first line, where its shape and the line to it are,
// is 0.875rem down.

/** Lines run down from each split, and across to each branch's shape. */
const line = "absolute bg-muted-foreground/60";
/** A line's place across a step of the tree, beneath the middle of a shape. */
const down = "left-[calc(0.375rem-0.5px)] w-px";
/** The words on a line, clear of its top and its bottom. */
const words = "py-1";

/** A step of the tree: a line running down through it where a split goes on. */
const Step = ({ goesOn }: { goesOn: boolean }) => (
  <span className="relative w-4 shrink-0">
    {goesOn && <span className={`${line} ${down} inset-y-0`} />}
  </span>
);

/** The line from the split above to a branch: down to it, and across. */
const Elbow = ({ last }: { last: boolean }) => (
  <span className="relative w-4 shrink-0">
    <span
      className={`${line} ${down} top-0 ${last ? "h-[0.875rem]" : "bottom-0"}`}
    />
    <span className={`${line} top-[0.875rem] left-[0.375rem] right-0 h-px`} />
  </span>
);

type Shape = "chance" | "choice" | "end";

const shapes: Record<Shape, string> = {
  chance: "rounded-full border-[1.5px] border-foreground",
  choice: "border-[1.5px] border-foreground",
  end: "bg-foreground [clip-path:polygon(0_0,100%_50%,0_100%)]",
};

/**
 * A split's shape, a circle for chance and a square for a choice, with its
 * line running on down to its branches; or an end's triangle.
 */
const Shaped = ({ shape }: { shape: Shape }) => (
  <span className="relative w-4 shrink-0">
    <span
      data-shape={shape}
      className={`absolute top-2 left-0 size-3 ${shapes[shape]}`}
    />
    {shape !== "end" && <span className={`${line} ${down} top-5 bottom-0`} />}
  </span>
);

/**
 * Where an amount sits on the scale: what an end pays as a bar from zero,
 * hatched below zero as every loss is; a split's figure as a mark. Zero, and
 * the tree's own figure, run down every line as thin rules.
 */
function OnTheScale({
  amount,
  pays,
  scale,
  figure,
  linked,
  setAside,
}: {
  amount?: unknown;
  pays: boolean;
  scale: Scale;
  figure?: number;
  linked?: Linked;
  setAside?: boolean;
}) {
  const at = asFigure(amount);
  if (!scale) return <span className={narrowHides} />;
  const zero = scale(0);
  const there = at === undefined ? undefined : scale(at);
  // A branch a choice sets aside is grey, hatched grey where it loses.
  const fill =
    at !== undefined && at < 0
      ? setAside
        ? "loss-bar [--loss:var(--tone-grey)]"
        : "loss-bar"
      : setAside
        ? "bg-(--tone-grey)"
        : "bg-(--tone-royal)";
  return (
    <span className={`relative self-stretch ${narrowHides}`}>
      <span
        data-zero=""
        className="absolute inset-y-0 w-px bg-border"
        style={{ left: `${zero}%` }}
      />
      {figure !== undefined && (
        <span
          data-figure-line=""
          className="absolute inset-y-0 border-l border-dashed border-muted-foreground"
          style={{ left: `${scale(figure)}%` }}
        />
      )}
      {there !== undefined && pays && (
        <span
          {...linked}
          data-pays=""
          className={`absolute top-2 h-3 min-w-px ${fill}`}
          style={{
            left: `${Math.min(zero, there)}%`,
            width: `${Math.abs(there - zero)}%`,
          }}
        />
      )}
      {there !== undefined && !pays && (
        <span
          {...linked}
          data-worth=""
          className="absolute top-[0.5625rem] size-2.5 -translate-x-1/2 rotate-45 border-[1.5px] border-foreground bg-card"
          style={{ left: `${there}%` }}
        />
      )}
    </span>
  );
}

/** One line of the tree, across the columns every line shares. */
const Line = ({ children }: { children: ReactNode }) => (
  <div aria-hidden="true" className="col-span-full grid grid-cols-subgrid">
    {children}
  </div>
);

/** An amount at the right of its line, written as the tree writes its amounts. */
function Amount({
  amount,
  shownAs,
  linked,
  changed,
  quiet,
}: {
  amount: unknown;
  shownAs: ShownAs;
  linked: Linked;
  changed?: boolean;
  quiet?: boolean;
}) {
  return (
    <span
      {...linked}
      data-changed={changed || undefined}
      data-quiet={quiet || undefined}
      className={`${words} self-start text-right whitespace-nowrap amount data-changed:bg-foreground/15 data-quiet:text-muted-foreground`}
    >
      <WrittenFigure value={amount} shownAs={shownAs} />
    </span>
  );
}

/** The root's line, a shape alone where the tree has no figure of its own. */
const Root = ({ shape, scale }: { shape: Shape; scale: Scale }) => (
  <Line>
    <span className="flex min-h-7 items-stretch">
      <Shaped shape={shape} />
    </span>
    <OnTheScale pays={false} scale={scale} />
    <span />
  </Line>
);

/** The root's line with the tree's own figure: its name, its mark and its amount. */
function RootFigure({
  shape,
  figure,
  shownAs,
  scale,
  changed,
}: {
  shape: Shape;
  figure: Figure;
  shownAs: ShownAs;
  scale: Scale;
  changed?: boolean;
}) {
  const linked = useLinkedAmount(figure.label);
  return (
    <Line>
      <span className="flex min-w-0 items-stretch">
        <Shaped shape={shape} />
        <span className={`${words} ml-1 min-w-0 font-medium wrap-anywhere`}>
          <span {...linked}>{figure.label}</span>
        </span>
      </span>
      <OnTheScale
        amount={figure.amount}
        pays={false}
        scale={scale}
        linked={linked}
      />
      <Amount
        amount={figure.amount}
        shownAs={shownAs}
        linked={linked}
        changed={changed}
      />
    </Line>
  );
}

/**
 * Whether a branch of a choice is set aside: the choice's figure is another
 * branch's amount, the larger. Unknown where either has no figure, or where
 * the choice's figure is no branch's amount, so the drawing cannot tell which
 * branch the choice takes.
 */
function setAside({
  ofChoice,
  amount,
  splitAmount,
  splitBranches,
}: DrawnBranch) {
  const taken = asFigure(splitAmount);
  if (!ofChoice || taken === undefined) return undefined;
  const isTaken = (one: unknown) => {
    const figure = asFigure(one);
    return (
      figure !== undefined &&
      Math.abs(figure - taken) <= 1e-9 * Math.max(1, Math.abs(taken))
    );
  };
  if (asFigure(amount) === undefined) return undefined;
  if (!splitBranches.some((branch) => isTaken(branch.amount))) return undefined;
  return !isTaken(amount);
}

/** One branch's line: the lines to it, its shape, chance, name and amount. */
function BranchLine({
  branch,
  shownAs,
  scale,
  figure,
  changed,
}: {
  branch: DrawnBranch;
  shownAs: ShownAs;
  scale: Scale;
  figure?: number;
  changed?: boolean[];
}) {
  const [pointer, name = pointer] = branch.names;
  const linked = either(useLinkedAmount(pointer), useLinkedAmount(name));
  const chanceLinked = either(
    useLinkedAmount(pointer + chanceWords),
    useLinkedAmount(name + chanceWords),
    linked,
  );
  const aside = setAside(branch);
  const shape: Shape = !branch.branches
    ? "end"
    : branch.chooses
      ? "choice"
      : "chance";
  return (
    <Line>
      <span
        data-set-aside={aside || undefined}
        className="flex min-w-0 items-stretch data-set-aside:text-muted-foreground"
      >
        {branch.goesOn.map((goesOn, place) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a step of the tree is its place
          <Step key={place} goesOn={goesOn} />
        ))}
        <Elbow last={branch.last} />
        <Shaped shape={shape} />
        <span className={`${words} ml-1 min-w-0 wrap-anywhere`}>
          {!branch.ofChoice && (
            <span
              {...chanceLinked}
              data-changed={changed?.[0] || undefined}
              className="mr-1.5 inline-block rounded-sm border border-border px-1 text-xs leading-4 whitespace-nowrap amount data-changed:bg-foreground/15"
            >
              <Chance value={branch.chance} />
            </span>
          )}
          <span {...linked}>{branch.label}</span>
        </span>
      </span>
      <OnTheScale
        amount={branch.amount}
        pays={!branch.branches}
        scale={scale}
        figure={figure}
        linked={linked}
        setAside={aside}
      />
      {!showsAmount(branch) ? (
        <span />
      ) : (
        <Amount
          amount={branch.amount}
          shownAs={shownAs}
          linked={linked}
          changed={changed?.[1]}
          quiet={aside || !!branch.branches}
        />
      )}
    </Line>
  );
}

/**
 * What is wrong with a split's chances, where each has a figure: one below 0%
 * or above 100%, or all of them not adding to 100%. The Student can move
 * chances there, so the drawing says so rather than the check.
 */
function wrongWithChances(branches: Branch[]) {
  const chances = branches.map(({ chance }) => asFigure(chance));
  if (!chances.every((chance) => chance !== undefined)) return undefined;
  if (chances.some((chance) => chance < 0 || chance > 100))
    return "are not each from 0% to 100%";
  return addsToTheWhole(chances) ? undefined : "do not add to 100%";
}

/** Says, beneath a split, what is wrong with its chances, if anything. */
function ChancesNote({
  branches,
  goesOn,
  after,
}: {
  branches: Branch[];
  goesOn: boolean[];
  after?: string;
}) {
  const wrong = wrongWithChances(branches);
  if (!wrong) return null;
  return (
    <p className="col-span-full flex items-stretch text-xs text-muted-foreground">
      {goesOn.map((on, place) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a step of the tree is its place
        <Step key={place} goesOn={on} />
      ))}
      <span className={`${words} ml-1`}>
        {after
          ? `The chances after ${after} ${wrong}.`
          : `The chances from the root ${wrong}.`}
      </span>
    </p>
  );
}

/**
 * The tree's figure written out as the root's chances times their amounts,
 * added up: only where every one has a figure, nothing is wrong with the
 * chances, and they come to the figure, so the Student never reads a false
 * sum. It writes the figures it is given, and works out none.
 */
function workingOf(
  branches: Branch[],
  figure: unknown,
  shownAs: ShownAs,
): string | undefined {
  const total = asFigure(figure);
  const terms = branches.flatMap(({ chance, amount }) => {
    const times = asFigure(chance);
    const pays = asFigure(amount);
    return times === undefined || pays === undefined
      ? []
      : [{ chance: times, amount: pays }];
  });
  if (
    total === undefined ||
    terms.length < branches.length ||
    wrongWithChances(branches) ||
    !isTheirSum(terms, total, shownAs)
  )
    return undefined;
  const sum = terms
    .map(({ chance, amount }) => {
      const written = writeFigure(amount, shownAs);
      return `${writeFigure(chance, asChance(chance))} × ${amount < 0 ? `(${written})` : written}`;
    })
    .join(" + ");
  return `${sum} = ${writeFigure(total, shownAs)}`;
}

/** The tree's figure written out, lit with the figure. */
function Working({ figure, working }: { figure: Figure; working: string }) {
  const linked = useLinkedAmount(figure.label);
  return (
    <p className="col-span-full flex items-stretch text-muted-foreground">
      <Step goesOn />
      <span className={`${words} ml-1`}>
        <span {...linked} className="amount">
          {working}
        </span>
      </span>
    </p>
  );
}

/**
 * What a screen reader hears in place of a chance, for a branch of a choice:
 * whether it is set aside, where the choice's figure tells.
 */
const choiceWords = {
  true: "a choice, set aside",
  false: "a choice, taken",
  undefined: "a choice",
};

/** The same figures, as a table, for a screen reader. */
function FiguresTable({
  label,
  figure,
  drawn,
  shownAs,
}: {
  label: string;
  figure?: Figure;
  drawn: DrawnBranch[];
  shownAs: ShownAs;
}) {
  return (
    <table className="sr-only">
      <caption>{label}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">Chance</th>
          <th scope="col">Amount</th>
        </tr>
      </thead>
      <tbody>
        {figure && (
          <tr>
            <th scope="row">{figure.label}</th>
            <td />
            <td>
              <WrittenFigure value={figure.amount} shownAs={shownAs} />
            </td>
          </tr>
        )}
        {drawn.map((branch) => {
          const aside = setAside(branch);
          return (
            <tr key={branch.pointer}>
              <th scope="row">{branch.path.join(", then ")}</th>
              <td>
                {branch.ofChoice ? (
                  choiceWords[String(aside) as keyof typeof choiceWords]
                ) : (
                  <Chance value={branch.chance} />
                )}
              </td>
              <td>
                {showsAmount(branch) && (
                  <WrittenFigure value={branch.amount} shownAs={shownAs} />
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * The tree drawn from its properties, each amount as its finance rule gave it:
 * a figure, or nothing where the rule refused. Apart from A2UI, so a test can
 * draw it with any figures.
 */
export function OutcomeTreeDrawing(props: OutcomeTree) {
  const { label, shownAs, figure, chooses, branches, note } = props;
  const drawn = branchesOf(props);
  const changed = useWhatChanged([
    asFigure(figure?.amount),
    ...drawn.flatMap(({ chance, amount }) => [
      asFigure(chance),
      asFigure(amount),
    ]),
  ]);
  const scale = scaleOf([figure?.amount, ...drawn.map(({ amount }) => amount)]);
  const figureAt = asFigure(figure?.amount);
  const working =
    figure?.writtenOut && !chooses
      ? workingOf(branches, figure.amount, shownAs)
      : undefined;
  return (
    // In a narrow pane the scale gives its room to the names, and narrower
    // still the words step down a size, keeping their lines.
    <div className="@container min-w-0">
      <div className="text-sm leading-5 @max-[22rem]:text-xs">
        <p aria-hidden="true" className="text-muted-foreground wrap-anywhere">
          {label}
        </p>
        <FiguresTable
          label={label}
          figure={figure}
          drawn={drawn}
          shownAs={shownAs}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(4rem,28%)_auto] gap-x-2 @max-[32rem]:grid-cols-[minmax(0,1fr)_auto]">
          {figure ? (
            <RootFigure
              shape={chooses ? "choice" : "chance"}
              figure={figure}
              shownAs={shownAs}
              scale={scale}
              changed={changed?.[0]}
            />
          ) : (
            <Root shape={chooses ? "choice" : "chance"} scale={scale} />
          )}
          {figure && working && <Working figure={figure} working={working} />}
          {!chooses && <ChancesNote branches={branches} goesOn={[true]} />}
          {drawn.map((branch, place) => (
            <BranchFrom
              key={branch.pointer}
              branch={branch}
              shownAs={shownAs}
              scale={scale}
              figure={figureAt}
              changed={changed?.slice(1 + place * 2, 3 + place * 2)}
            />
          ))}
        </div>
        {note && <p className="pt-1 text-xs text-muted-foreground">{note}</p>}
      </div>
    </div>
  );
}

export const OutcomeTreeView = createComponentImplementation(
  OutcomeTreeApi,
  ({ props }) => <OutcomeTreeDrawing {...props} />,
);

/**
 * A branch's line, and beneath it, where something is wrong with the chances
 * of its own split, a note.
 */
function BranchFrom(props: {
  branch: DrawnBranch;
  shownAs: ShownAs;
  scale: Scale;
  figure?: number;
  changed?: boolean[];
}) {
  const { branch } = props;
  return (
    <>
      <BranchLine {...props} />
      {branch.branches && !branch.chooses && (
        <ChancesNote
          branches={branch.branches}
          goesOn={[...branch.goesOn, !branch.last, true]}
          after={branch.label}
        />
      )}
    </>
  );
}
