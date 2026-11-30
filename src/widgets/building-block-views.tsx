"use client";

// The Building blocks as the Student sees them, in the Royal blocks look, and
// the finance rules they run in the browser. A Widget is drawn only from these:
// none of A2UI's standard pieces is in the set.

import { createComponentImplementation, useA2uiSurface } from "@a2ui/react";
import { Catalog, createFunctionImplementation } from "@a2ui/web_core";
import {
  type CSSProperties,
  createContext,
  Fragment,
  type ReactNode,
  useContext,
  useId,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { writeFigure } from "@/lesson-plans/figures";
import {
  AmountSliderApi,
  AskChatbotApi,
  BlockStacksApi,
  buildingBlocksId,
  financeRuleApis,
  PaymentSplitApi,
  StepDownApi,
  type Tone,
  WidgetFrameApi,
} from "./building-blocks";
import { runFinanceRule } from "./finance-rules";
import { useLinkedAmount } from "./linked-highlighting";

const asFigure = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** A solid block's lit top edge, in the Royal blocks look. */
const litTop = "shadow-[inset_0_2px_0_rgb(255_255_255/0.25)]";

const written = (value: unknown) => {
  const figure = asFigure(value);
  return figure === undefined ? "—" : writeFigure(figure);
};

const WidgetFrame = createComponentImplementation(
  WidgetFrameApi,
  ({ props, buildChild }) => (
    <article className="flex min-h-0 flex-1 flex-col gap-4 px-8 pt-6 pb-6">
      <h2 className="text-2xl font-bold tracking-tight text-balance">
        {props.title}
      </h2>
      {props.children.map((child) =>
        typeof child === "string" ? (
          <Fragment key={child}>{buildChild(child)}</Fragment>
        ) : (
          <Fragment key={child.id}>
            {buildChild(child.id, child.basePath)}
          </Fragment>
        ),
      )}
    </article>
  ),
);

type Block = {
  label: string;
  group?: string;
  amount?: unknown;
  tone: Tone;
};

/**
 * Where each block stands on a scale from `lowest` to `highest`, in percent of
 * its height: blocks at or above zero stack up from the floor, and blocks below
 * zero hang down from it.
 */
function onTheScale(blocks: Block[], lowest: number, highest: number) {
  const share = (amount: number) =>
    (Math.abs(amount) / (highest - lowest)) * 100;
  const floor = share(lowest);
  let above = 0;
  let below = 0;
  const placed = blocks.map((block) => {
    const amount = asFigure(block.amount) ?? 0;
    if (amount >= 0) {
      const place: CSSProperties = {
        bottom: `${floor + share(above)}%`,
        height: `${share(amount)}%`,
      };
      above += amount;
      return { ...block, place, belowZero: false };
    }
    const place: CSSProperties = {
      top: `${100 - floor + share(below)}%`,
      height: `${share(amount)}%`,
    };
    below -= amount;
    return { ...block, place, belowZero: true };
  });
  return { floor, top: floor + share(above), placed };
}

function Stack({
  label,
  total,
  blocks,
  lowest,
  highest,
}: {
  label: string;
  total: unknown;
  blocks: Block[];
  lowest: number;
  highest: number;
}) {
  const labelId = useId();
  const { floor, top, placed } = onTheScale(blocks, lowest, highest);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a stack is a named group of blocks, not of form fields
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex min-h-0 flex-col gap-2"
    >
      <p id={labelId} className="text-center text-sm font-semibold">
        {label}
      </p>
      <div className="relative mt-10 min-h-0 flex-1">
        <hr
          className="absolute -inset-x-3 m-0 border-0 border-t-2 border-dotted border-muted-foreground/60"
          style={{ bottom: `${floor}%` }}
        />
        <p
          className="absolute inset-x-0 pb-1 text-center text-3xl leading-none font-extrabold tracking-tight tabular-nums transition-[bottom] duration-200 motion-reduce:transition-none"
          style={{ bottom: `${top}%` }}
        >
          <span className="sr-only">Total </span>
          {written(total)}
        </p>
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
        <ol role="list">
          {placed.map((block) => (
            <StackBlock key={block.label} {...block} />
          ))}
        </ol>
      </div>
    </div>
  );
}

function StackBlock({
  label,
  group,
  amount,
  tone,
  place,
  belowZero,
}: Block & { place: CSSProperties; belowZero: boolean }) {
  const linked = useLinkedAmount(label, tone);
  return (
    <li
      {...linked}
      className={`absolute inset-x-0 rounded-sm ${litTop} transition-[bottom,top,height] duration-200 motion-reduce:transition-none ${belowZero ? "" : "overflow-hidden"}`}
      style={{ ...place, backgroundColor: `var(--tone-${tone})` }}
    >
      {/* A block below zero hangs from the floor, its words beneath it. */}
      <span
        className={`flex items-start justify-between gap-2 px-3 py-1 text-sm leading-tight ${belowZero ? "absolute inset-x-0 top-full" : "text-[#f6f8fd]"}`}
      >
        <span className="min-w-0 truncate">
          <span className="font-semibold">{label}</span>{" "}
          {group && <span className="text-xs opacity-80">{group}</span>}
        </span>{" "}
        <span className="shrink-0 font-semibold tabular-nums">
          {written(amount)}
          {belowZero && (
            <>
              {" "}
              <span className="text-xs font-normal">below zero</span>
            </>
          )}
        </span>
      </span>
    </li>
  );
}

const BlockStacks = createComponentImplementation(
  BlockStacksApi,
  ({ props }) => (
    <figure className="m-0 flex min-h-48 flex-1 flex-col gap-2">
      {props.date && (
        <figcaption className="text-sm text-muted-foreground">
          {props.date}
        </figcaption>
      )}
      <div
        className="grid min-h-0 flex-1 gap-x-6 pb-6"
        style={{
          gridTemplateColumns: `repeat(${props.stacks.length}, minmax(0, 1fr))`,
        }}
      >
        {props.stacks.map((stack) => (
          <Stack
            key={stack.label}
            label={stack.label}
            total={stack.total}
            blocks={stack.blocks}
            lowest={props.lowest}
            highest={props.highest}
          />
        ))}
      </div>
    </figure>
  ),
);

/** The share of a scale from zero to `highest` an amount takes, in percent. */
const shareOf = (amount: unknown, highest: number) =>
  `${(Math.max(asFigure(amount) ?? 0, 0) / highest) * 100}%`;

const ordinals = ["first", "second", "third", "fourth"];

/**
 * A figure beside a share: what they lost, or what they gained or lost. A
 * loss is drawn in the colour of a loss, and a gain carries its plus.
 */
function Beside({
  label,
  amount,
  reads,
}: {
  label: string;
  amount?: unknown;
  reads: "loss" | "gain or loss";
}) {
  const linked = useLinkedAmount(label);
  const figure = asFigure(amount) ?? 0;
  const isLoss = reads === "loss" ? figure > 0 : figure < 0;
  const isGain = reads === "gain or loss" && figure > 0;
  return (
    <>
      {" "}
      <span
        {...linked}
        className="col-start-4 flex flex-col text-sm leading-tight"
      >
        <span className="text-muted-foreground">{label}</span>{" "}
        <span
          className={`font-semibold tabular-nums ${isLoss ? "text-loss" : ""}`}
        >
          {isGain ? "+" : ""}
          {written(amount)}
        </span>
      </span>
    </>
  );
}

/** The rows of a split, on one grid so their bars share one scale. */
const claimRows =
  "grid grid-cols-[7.5rem_minmax(0,1fr)_4.5rem_8rem] items-center gap-x-3";

/**
 * One row of a claim on the amount: what they put in, drawn as an outline, or
 * what they get, drawn solid, on the split's scale.
 */
function ClaimRow({
  label,
  amount,
  tone,
  highest,
  drawn,
  children,
}: {
  label: string;
  amount?: unknown;
  tone: Tone;
  highest: number;
  drawn: "put in" | "gets";
  children?: ReactNode;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <li {...linked} className={claimRows}>
      <span className="text-sm">{label}</span>{" "}
      <span className="relative h-6">
        <span
          className={`absolute inset-y-0 left-0 rounded-sm transition-[width] duration-200 motion-reduce:transition-none ${drawn === "put in" ? "border-2 border-dashed" : litTop}`}
          style={{
            width: shareOf(amount, highest),
            [drawn === "put in" ? "borderColor" : "backgroundColor"]:
              `var(--tone-${tone})`,
          }}
        />
      </span>
      <span className="text-right font-semibold tabular-nums">
        {written(amount)}
      </span>
      {children}
    </li>
  );
}

const PaymentSplit = createComponentImplementation(
  PaymentSplitApi,
  ({ props }) => {
    const { amount, highest, claims } = props;
    const splitId = useId();
    // Each share follows the one paid before it, along one bar.
    let paidSoFar = 0;
    const shares = claims.map(({ label, gets, tone }) => {
      const share = Math.max(asFigure(gets.amount) ?? 0, 0);
      const place = {
        left: shareOf(paidSoFar, highest),
        width: shareOf(share, highest),
      };
      paidSoFar += share;
      return { label, tone, place };
    });
    const linked = useLinkedAmount(amount.label);

    return (
      <figure className="m-0 flex flex-col gap-6">
        {/* biome-ignore lint/a11y/useSemanticElements: the split is a named group of shares, not of form fields */}
        <div
          {...linked}
          role="group"
          aria-labelledby={splitId}
          className={claimRows}
        >
          <span id={splitId} className="text-sm font-semibold">
            {amount.label}
          </span>
          {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
          <ol role="list" className="relative h-9">
            {shares.map((share) => (
              <li
                key={share.label}
                className={`@container absolute inset-y-0 overflow-hidden rounded-sm ${litTop} transition-[left,width] duration-200 motion-reduce:transition-none`}
                style={{
                  ...share.place,
                  backgroundColor: `var(--tone-${share.tone})`,
                }}
              >
                {/* A share too narrow for its name shows only its colour. */}
                <span className="block truncate px-2 py-1.5 text-sm text-[#f6f8fd] @max-[5rem]:sr-only">
                  {share.label}
                </span>
              </li>
            ))}
          </ol>
          <span className="text-right text-2xl font-extrabold tracking-tight tabular-nums">
            {written(amount.amount)}
          </span>
        </div>
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
        <ol role="list" className="flex flex-col gap-4">
          {claims.map((claim, place) => (
            <li key={claim.label}>
              {/* biome-ignore lint/a11y/useSemanticElements: one claim on the amount is a named group of figures, not of form fields */}
              <div
                role="group"
                aria-label={`${claim.label}, paid ${ordinals[place]}`}
                className="flex flex-col gap-1.5"
              >
                <p className="text-sm">
                  <span className="font-semibold">{claim.label}</span>{" "}
                  <span className="text-muted-foreground">
                    · paid {ordinals[place]}
                  </span>
                </p>
                {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
                <ul role="list" className="flex flex-col gap-1.5">
                  <ClaimRow
                    {...claim.putIn}
                    highest={highest}
                    tone={claim.tone}
                    drawn="put in"
                  />
                  <ClaimRow
                    {...claim.gets}
                    highest={highest}
                    tone={claim.tone}
                    drawn="gets"
                  >
                    {claim.loss && <Beside {...claim.loss} reads="loss" />}
                    {claim.gainOrLoss && (
                      <Beside {...claim.gainOrLoss} reads="gain or loss" />
                    )}
                  </ClaimRow>
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </figure>
    );
  },
);

type Line = {
  kind: "start" | "cost" | "profit";
  label: string;
  amount?: unknown;
  measures?: string;
  tone: Tone;
};

/**
 * Where each line's bar stands on a scale from `lowest` to `highest`, in
 * percent of its width. A start or a profit is a bar from zero; a cost is a
 * block stepping down from where the line above it ends.
 */
function onTheStepScale(lines: Line[], lowest: number, highest: number) {
  const span = highest - lowest;
  const at = (value: number) => ((value - lowest) / span) * 100;
  let level = 0;
  const placed = lines.map((line) => {
    const amount = asFigure(line.amount) ?? 0;
    const [from, to] =
      line.kind === "cost" ? [level - amount, level] : [0, amount];
    level = line.kind === "cost" ? level - amount : amount;
    const place: CSSProperties = {
      left: `${at(Math.min(from, to))}%`,
      width: `${(Math.abs(to - from) / span) * 100}%`,
    };
    return { ...line, place, isLoss: line.kind === "profit" && amount < 0 };
  });
  return { floor: `${at(0)}%`, placed };
}

/**
 * Which lines changed when the amounts last moved: undefined until they first
 * move, then whether each line's amount differs from what it was just before.
 */
function useWhatChanged(amounts: (number | undefined)[]) {
  const [before, setBefore] = useState(amounts);
  const [changed, setChanged] = useState<boolean[]>();
  const moved =
    amounts.length !== before.length ||
    amounts.some((amount, place) => amount !== before[place]);
  if (moved) {
    setBefore(amounts);
    setChanged(amounts.map((amount, place) => amount !== before[place]));
  }
  return changed;
}

/**
 * One line of a step-down. `changed` says whether it changed when the amounts
 * last moved, and is undefined until they first move.
 */
function StepLine({
  kind,
  label,
  amount,
  measures,
  tone,
  place,
  isLoss,
  floor,
  changed,
}: Line & {
  place: CSSProperties;
  isLoss: boolean;
  floor: string;
  changed?: boolean;
}) {
  const linked = useLinkedAmount(label, tone);
  const unchanged = changed === false;
  const isCost = kind === "cost";
  return (
    <li
      {...linked}
      data-changed={changed || undefined}
      className={`group grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_4.5rem_5rem] items-center gap-x-3 rounded-sm text-sm leading-tight transition-opacity duration-200 motion-reduce:transition-none ${unchanged ? "opacity-60" : ""}`}
    >
      <span>
        {isCost && <span className="text-muted-foreground">minus </span>}
        <span className={isCost ? "" : "font-semibold"}>{label}</span>
      </span>{" "}
      <span className="relative h-4">
        <hr
          aria-orientation="vertical"
          className="absolute -inset-y-1 m-0 h-auto border-0 border-l-2 border-dotted border-muted-foreground/60"
          style={{ left: floor }}
        />
        <span
          data-bar
          className={`absolute inset-y-0 rounded-sm transition-[left,width] duration-200 motion-reduce:transition-none group-data-[changed]:ring-2 group-data-[changed]:ring-foreground ${isLoss ? "loss-bar" : litTop}`}
          style={{
            ...place,
            ...(!isLoss && { backgroundColor: `var(--tone-${tone})` }),
          }}
        />
      </span>
      <span
        className={`text-right tabular-nums ${isCost ? "" : "font-semibold"} ${isLoss ? "text-loss" : ""}`}
      >
        {written(amount)}
      </span>
      <span className="text-xs">
        {isLoss && (
          <>
            {" "}
            <span className="font-semibold text-loss">a loss</span>
          </>
        )}
        {unchanged && (
          <>
            {" "}
            <span className="text-muted-foreground">unchanged</span>
          </>
        )}
      </span>
      {measures && (
        <>
          {" "}
          <span className="col-span-2 col-start-1 pb-0.5 text-xs text-muted-foreground">
            {measures}
          </span>
        </>
      )}
    </li>
  );
}

const StepDown = createComponentImplementation(StepDownApi, ({ props }) => {
  const dateId = useId();
  const { floor, placed } = onTheStepScale(
    props.lines,
    props.lowest,
    props.highest,
  );
  const changed = useWhatChanged(
    props.lines.map((line) => asFigure(line.amount)),
  );

  return (
    <figure className="m-0 flex flex-col gap-1">
      {props.date && (
        <figcaption id={dateId} className="text-sm text-muted-foreground">
          {props.date}
        </figcaption>
      )}
      <ol
        // biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list
        role="list"
        aria-labelledby={props.date ? dateId : undefined}
        className="flex flex-col gap-0.5"
      >
        {placed.map((line, place) => (
          <StepLine
            key={line.label}
            {...line}
            floor={floor}
            changed={changed?.[place]}
          />
        ))}
      </ol>
    </figure>
  );
});

/** Keeps a typed amount to the slider's range and step. */
function keptTo(amount: number, min: number, max: number, step: number) {
  const steps = Math.round((Math.min(max, Math.max(min, amount)) - min) / step);
  return Math.min(max, Number((min + steps * step).toFixed(10)));
}

const AmountSlider = createComponentImplementation(
  AmountSliderApi,
  ({ props }) => {
    const id = useId();
    const { label, min, max, step, setValue } = props;
    const value = asFigure(props.value) ?? min;
    const linked = useLinkedAmount(label);
    // What the Student is typing, until they finish with Enter or by leaving
    // the box. A number that already keeps to the range and step counts at once.
    const [typing, setTyping] = useState<string>();

    function type(text: string) {
      setTyping(text);
      const amount = Number(text);
      if (text.trim() && keptTo(amount, min, max, step) === amount) {
        setValue(amount);
      }
    }

    function finishTyping() {
      if (typing === undefined) return;
      const amount = Number(typing);
      if (typing.trim() && Number.isFinite(amount)) {
        setValue(keptTo(amount, min, max, step));
      }
      setTyping(undefined);
    }

    return (
      <div
        {...linked}
        className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] items-center gap-x-4 rounded-md"
      >
        <label htmlFor={`${id}-slider`} className="text-sm font-medium">
          {label}
        </label>
        <input
          id={`${id}-slider`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={written(value)}
          onChange={(event) => {
            setTyping(undefined);
            setValue(Number(event.target.value));
          }}
          className="accent-primary"
        />
        <input
          type="number"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={typing ?? value}
          onChange={(event) => type(event.target.value)}
          onBlur={finishTyping}
          onKeyDown={(event) => {
            if (event.key === "Enter") finishTyping();
          }}
          className="w-24 rounded-md border border-border bg-background px-2 py-1 text-right tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
      </div>
    );
  },
);

/** The finance rules, run in the browser whenever an amount they use moves. */
const financeRuleFunctions = financeRuleApis.map((api) =>
  createFunctionImplementation(api, ({ amounts }) =>
    runFinanceRule(
      api.name,
      amounts.map((amount) => asFigure(amount) ?? Number.NaN),
    ),
  ),
);

/** The open Lesson supplies its turn handler. Replayed Widgets elsewhere stay read-only. */
export const AskFromWidget = createContext<
  ((surface: string, label: string) => void) | undefined
>(undefined);
const AskChatbot = createComponentImplementation(
  AskChatbotApi,
  ({ props: { label } }) => {
    const ask = useContext(AskFromWidget);
    const surface = useA2uiSurface();
    return (
      <Button
        variant="outline"
        type="button"
        disabled={!ask || !surface}
        className="self-start border-primary text-primary"
        onClick={() => surface && ask?.(surface.id, label)}
      >
        {label}
      </Button>
    );
  },
);

/** The Building block set, as the browser draws it. */
export const buildingBlockViews = new Catalog(
  buildingBlocksId,
  "1.0",
  [WidgetFrame, BlockStacks, PaymentSplit, StepDown, AmountSlider, AskChatbot],
  financeRuleFunctions,
);
