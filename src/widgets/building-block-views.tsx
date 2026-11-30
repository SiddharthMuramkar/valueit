"use client";

// The Building blocks as the Student sees them, flat blocks in Ledger's
// colours, and the finance rules they run in the browser. A Widget is drawn
// only from these: none of A2UI's standard pieces is in the set.

import { createComponentImplementation, useA2uiSurface } from "@a2ui/react";
import { Catalog, createFunctionImplementation } from "@a2ui/web_core";
import {
  type CSSProperties,
  createContext,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { writeFigure } from "@/lesson-plans/figures";
import { asControl, type Control } from "./amounts";
import {
  AmountSliderApi,
  AskChatbotApi,
  BlockStacksApi,
  BridgeApi,
  buildingBlocksId,
  childRows,
  financeRuleApis,
  ItemisedBridgeApi,
  isTone,
  LedgerStacksApi,
  LinksApi,
  MarkedSwitchApi,
  PaymentSplitApi,
  SideBySideApi,
  StepDownApi,
  type Tone,
  TwoWaySwitchApi,
  WidgetFrameApi,
} from "./building-blocks";
import { runFinanceRule } from "./finance-rules";
import { useLightLinks, useLinkedAmount } from "./linked-highlighting";

const asFigure = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/**
 * A solid block is flat: its face in its tone, with the tone's 1px edge drawn
 * inside it by `edged`.
 */
const edged = "shadow-[inset_0_0_0_1px_var(--edge)]";
const faceOf = (tone: Tone) =>
  ({
    backgroundColor: `var(--tone-${tone})`,
    "--edge": `var(--tone-${tone}-edge)`,
  }) as CSSProperties;

const written = (value: unknown) => {
  const figure = asFigure(value);
  return figure === undefined ? "—" : writeFigure(figure);
};

type Scale = { lowest: number; highest: number };

/**
 * The scale, stretched where an amount reaches past it. Below zero it stretches
 * a quarter further, to leave room for the words beneath a hanging block.
 */
function stretched(scale: Scale, reaches: Iterable<Scale>): Scale {
  let { lowest, highest } = scale;
  for (const reach of reaches) {
    lowest = Math.min(lowest, reach.lowest * 1.25);
    highest = Math.max(highest, reach.highest);
  }
  return { lowest, highest };
}

/**
 * The one scale the blocks inside a side by side are drawn on. Each says how
 * far its amounts reach, so the scale stretches for both cases at once.
 */
const OneScale = createContext<
  | { scale: Scale; reach(key: string, reach: Scale | undefined): void }
  | undefined
>(undefined);

/**
 * The scale a block is drawn on: its own, or inside a side by side the one
 * both cases share, told how far this block's amounts reach.
 */
function useOneScale(own: Scale, reach: Scale): Scale {
  const shared = useContext(OneScale);
  const report = shared?.reach;
  const key = useId();
  const { lowest, highest } = reach;
  useLayoutEffect(() => {
    report?.(key, { lowest, highest });
    return () => report?.(key, undefined);
  }, [report, key, lowest, highest]);
  return shared?.scale ?? own;
}

/** The Lesson pane can offer actions for the Widget currently on screen. */
export const WidgetFrameAction = createContext<ReactNode>(null);

const WidgetFrame = createComponentImplementation(
  WidgetFrameApi,
  ({ props, buildChild }) => (
    <article className="flex min-h-0 flex-1 flex-col gap-4 px-8 pt-6 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="widget-title text-2xl font-medium tracking-tight text-balance">
          {props.title}
        </h2>
        {useContext(WidgetFrameAction)}
      </div>
      {childRows(props.children, props.pairedWithNext).map((row) => {
        const first = row[0];
        const key = typeof first === "string" ? first : first.id;
        const pieces = row.map((child) =>
          typeof child === "string" ? (
            <Fragment key={child}>{buildChild(child)}</Fragment>
          ) : (
            <Fragment key={child.id}>
              {buildChild(child.id, child.basePath)}
            </Fragment>
          ),
        );
        return row.length === 1 ? (
          <Fragment key={key}>{pieces}</Fragment>
        ) : (
          <div className="widget-pair" key={key}>
            {pieces}
          </div>
        );
      })}
    </article>
  ),
);

type Block = {
  label: string;
  group?: string;
  amount?: unknown;
  belowZero?: string;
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
    const length = share(amount);
    const hangs = amount < 0;
    if (hangs) below += length;
    const start = hangs ? floor - below : floor + above;
    if (!hangs) above += length;
    return { ...block, start, length, hangs };
  });
  return { floor, top: floor + above, placed };
}

/** How far stacks of blocks reach: up from the floor, and down below it. */
function reachOf(stacks: { blocks: Block[] }[]): Scale {
  let lowest = 0;
  let highest = 0;
  for (const { blocks } of stacks) {
    let above = 0;
    let below = 0;
    for (const block of blocks) {
      const amount = asFigure(block.amount) ?? 0;
      if (amount >= 0) above += amount;
      else below += amount;
    }
    lowest = Math.min(lowest, below);
    highest = Math.max(highest, above);
  }
  return { lowest, highest };
}

function OriginalStack({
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
  const linkedTotal = useLinkedAmount(label);
  const { floor, top, placed } = onTheScale(blocks, lowest, highest);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a stack is a named group of blocks, not of form fields
    <div
      role="group"
      aria-labelledby={labelId}
      className="original-stack flex min-h-0 flex-col gap-2"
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
          {...linkedTotal}
          className="absolute inset-x-0 pb-1 text-center text-3xl leading-none font-strong tracking-tight tabular-nums transition-[bottom] duration-200 motion-reduce:transition-none"
          style={{ bottom: `${top}%` }}
        >
          <span className="sr-only">Total </span>
          {written(total)}
        </p>
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
        <ol role="list">
          {placed.map((block) => (
            <OriginalStackBlock
              key={block.label}
              {...block}
              place={{ bottom: `${block.start}%`, height: `${block.length}%` }}
            />
          ))}
        </ol>
      </div>
    </div>
  );
}

function OriginalStackBlock({
  label,
  group,
  amount,
  belowZero,
  tone,
  place,
  hangs,
}: Block & { place: CSSProperties; hangs: boolean }) {
  const sharedScale = useContext(OneScale);
  const linked = useLinkedAmount(label, tone);
  const words = (
    <span className="flex items-start justify-between gap-2">
      <span className="min-w-0 truncate">
        <span className="font-semibold">{label}</span>{" "}
        {group && <span className="text-xs">{group}</span>}
      </span>{" "}
      <span className="shrink-0 font-semibold tabular-nums">
        {written(amount)}
      </span>
    </span>
  );
  return (
    <li
      {...linked}
      className={`absolute inset-x-0 rounded-sm ${edged} transition-[bottom,top,height] duration-200 motion-reduce:transition-none ${hangs ? "" : sharedScale ? "standing-block overflow-hidden" : "overflow-hidden"}`}
      style={
        {
          ...place,
          ...faceOf(tone),
          "--original-tone": `var(--tone-${tone})`,
          "--original-ink": `var(--tone-${tone}-ink)`,
          "--segment-start": place.bottom,
          "--segment-width": place.height,
        } as CSSProperties
      }
    >
      {hangs ? (
        // A block below zero hangs from the floor, its words beneath it.
        <span className="absolute inset-x-0 top-full px-3 py-1 text-sm leading-tight">
          {words}{" "}
          <span className="block text-xs">{belowZero ?? "below zero"}</span>
        </span>
      ) : (
        // A block too short for its words shows only its colour.
        <span className="block px-3 py-1 text-sm leading-tight text-(--original-ink)">
          {words}
        </span>
      )}
    </li>
  );
}

function Stack({
  label,
  total,
  blocks,
  lowest,
  highest,
  controls,
}: {
  label: string;
  total: unknown;
  blocks: Block[];
  lowest: number;
  highest: number;
  controls?: Map<string, Control>;
}) {
  const linkedTotal = useLinkedAmount(label);
  const labelId = useId();
  const { floor, placed } = onTheScale(blocks, lowest, highest);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a stack is a named group of blocks, not of form fields
    <div role="group" aria-labelledby={labelId} className="stack-group">
      <div className="stack-heading">
        <span id={labelId}>{label}</span>{" "}
        <strong {...linkedTotal} className="tabular-nums">
          <span className="sr-only">Total </span>
          {written(total)}
        </strong>
      </div>
      <div
        className="stack-plot"
        style={{ "--floor": `${floor}%` } as CSSProperties}
      >
        <hr />
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list */}
        <ol role="list">
          {placed.map((block, index) => (
            <StackBlock
              key={block.label}
              {...block}
              index={index}
              scale={highest - lowest}
              control={controls?.get(block.label)}
            />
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
  belowZero,
  tone,
  start,
  length,
  hangs,
  index,
  scale,
  control,
}: Block & {
  start: number;
  length: number;
  hangs: boolean;
  index: number;
  scale: number;
  control?: Control;
}) {
  const surface = useA2uiSurface();
  const drag = useRef<
    | {
        id: number;
        position: number;
        value: number;
        perPixel: number;
        horizontal: boolean;
      }
    | undefined
  >(undefined);
  const linked = useLinkedAmount(label, tone);
  return (
    <li
      {...linked}
      style={
        {
          "--segment-tone": `var(--tone-${tone})`,
          "--segment-edge": `var(--tone-${tone}-edge)`,
          "--segment-ink": `var(--tone-${tone}-ink)`,
          "--legend-order": hangs ? index : -index,
          "--pattern-gap": `${index + 2}px`,
        } as CSSProperties
      }
    >
      <span
        aria-hidden="true"
        data-bar
        data-adjustable={control ? true : undefined}
        onPointerDown={
          control &&
          ((event) => {
            if (!event.isPrimary || event.button !== 0) return;
            const plot = event.currentTarget.offsetParent;
            if (!plot) return;
            const horizontal =
              getComputedStyle(plot).getPropertyValue("--horizontal").trim() ===
              "1";
            const pixels = horizontal ? plot.clientWidth : plot.clientHeight;
            if (!pixels) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              id: event.pointerId,
              horizontal,
              position: horizontal ? event.clientX : -event.clientY,
              perPixel: scale / pixels,
              value: asFigure(amount) ?? 0,
            };
          })
        }
        onPointerMove={
          control &&
          ((event) => {
            const grip = drag.current;
            if (grip?.id !== event.pointerId) return;
            const delta =
              (grip.horizontal ? event.clientX : -event.clientY) -
              grip.position;
            surface?.dataModel.set(
              `/${control.amount}`,
              keptTo(
                grip.value + delta * grip.perPixel,
                control.min,
                control.max,
                control.step,
              ),
            );
          })
        }
        onLostPointerCapture={() => {
          drag.current = undefined;
        }}
        style={
          {
            "--segment-start": `${start}%`,
            "--segment-width": `${length}%`,
          } as CSSProperties
        }
      />
      <span>{label}</span>{" "}
      {group && (
        <>
          <span className="text-muted-foreground">{group}</span>{" "}
        </>
      )}
      <span className="tabular-nums">{written(amount)}</span>
      {hangs && (
        <>
          {" "}
          <span>{belowZero ?? "below zero"}</span>
        </>
      )}
    </li>
  );
}

function stackView(api: typeof BlockStacksApi) {
  const StackDrawing = api === BlockStacksApi ? OriginalStack : Stack;
  return createComponentImplementation(api, ({ props, context }) => {
    // Only a directly bound amount with its own slider can be dragged. Calculated figures follow it.
    const byPath = new Map<string, Control>();
    for (const model of context.surfaceComponents.values) {
      const control = asControl({ component: model.type, ...model.properties });
      if (control) byPath.set(`/${control.amount}`, control);
    }
    const bindings = context.componentModel.properties.stacks as {
      blocks: { label: string; amount?: { "@path"?: string } }[];
    }[];
    const { lowest, highest } = useOneScale(props, reachOf(props.stacks));
    return (
      <figure className="m-0 flex min-h-48 flex-1 flex-col gap-2">
        {props.date && (
          <figcaption className="text-sm text-muted-foreground">
            {props.date}
          </figcaption>
        )}
        <div
          className={
            api === BlockStacksApi
              ? "grid min-h-0 flex-1 gap-x-6 pb-6"
              : "stack-columns grid min-h-0 flex-1 gap-x-3"
          }
          style={{
            gridTemplateColumns: `repeat(${props.stacks.length}, minmax(0, 1fr))`,
          }}
        >
          {props.stacks.map((stack, index) => (
            <StackDrawing
              controls={
                new Map(
                  bindings[index].blocks.flatMap((block) => {
                    const path = block.amount?.["@path"];
                    const control = path && byPath.get(path);
                    return control ? [[block.label, control]] : [];
                  }),
                )
              }
              key={stack.label}
              label={stack.label}
              total={stack.total}
              blocks={stack.blocks}
              lowest={lowest}
              highest={highest}
            />
          ))}
        </div>
      </figure>
    );
  });
}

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
          className={`font-semibold tabular-nums ${isLoss ? "text-(--loss)" : ""}`}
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
          className={`absolute inset-y-0 left-0 rounded-sm transition-[width] duration-200 motion-reduce:transition-none ${drawn === "put in" ? "border-2 border-dashed" : edged}`}
          style={{
            width: shareOf(amount, highest),
            ...(drawn === "put in"
              ? { borderColor: `var(--tone-${tone}-edge)` }
              : faceOf(tone)),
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
                className={`@container absolute inset-y-0 overflow-hidden rounded-sm ${edged} transition-[left,width] duration-200 motion-reduce:transition-none`}
                style={{
                  ...share.place,
                  ...faceOf(share.tone),
                  color: `var(--tone-${share.tone}-ink)`,
                }}
              >
                {/* A share too narrow for its name shows only its colour. */}
                <span className="block truncate px-2 py-1.5 text-sm @max-[5rem]:sr-only">
                  {share.label}
                </span>
              </li>
            ))}
          </ol>
          <span className="text-right text-2xl font-strong tracking-tight tabular-nums">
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

/** How far a step-down's lines reach, either side of zero. */
function reachOfLines(lines: Line[]): Scale {
  let level = 0;
  let lowest = 0;
  let highest = 0;
  for (const line of lines) {
    const amount = asFigure(line.amount) ?? 0;
    level = line.kind === "cost" ? level - amount : amount;
    lowest = Math.min(lowest, level);
    highest = Math.max(highest, level);
  }
  return { lowest, highest };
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
      // In a narrow step-down, its bar goes beneath its words.
      className={`group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-sm text-sm leading-tight transition-opacity duration-200 motion-reduce:transition-none @md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_4.5rem_5rem] ${unchanged ? "opacity-60" : ""}`}
    >
      <span>
        {isCost && <span className="text-muted-foreground">minus </span>}
        <span className={isCost ? "" : "font-semibold"}>{label}</span>
      </span>{" "}
      <span className="relative col-span-full row-start-2 h-4 @md:col-span-1 @md:col-start-2 @md:row-start-1">
        <hr
          aria-orientation="vertical"
          className="absolute -inset-y-1 m-0 h-auto border-0 border-l-2 border-dotted border-muted-foreground/60"
          style={{ left: floor }}
        />
        <span
          data-bar
          className={`absolute inset-y-0 rounded-sm transition-[left,width] duration-200 motion-reduce:transition-none group-data-[changed]:ring-2 group-data-[changed]:ring-foreground ${isLoss ? "loss-bar" : edged}`}
          style={{ ...place, ...(!isLoss && faceOf(tone)) }}
        />
      </span>
      <span
        className={`text-right tabular-nums ${isCost ? "" : "font-semibold"} ${isLoss ? "text-(--loss)" : ""}`}
      >
        {written(amount)}
      </span>
      <span className="text-xs">
        {isLoss && (
          <>
            {" "}
            <span className="font-semibold text-(--loss)">a loss</span>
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
  const { lowest, highest } = useOneScale(props, reachOfLines(props.lines));
  const { floor, placed } = onTheStepScale(props.lines, lowest, highest);
  const changed = useWhatChanged(
    props.lines.map((line) => asFigure(line.amount)),
  );

  return (
    <figure className="@container m-0 flex flex-col gap-1">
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

type Named = { label: string; amount?: unknown };

/**
 * Where each line of a bridge stands on its scale, in percent of its width.
 * The opening and closing amounts are bars from zero; each step is a block from
 * where the amount stood after the step before it. Where the amount reaches
 * past the scale, the scale stretches to show it.
 */
function onTheBridge(
  start: number,
  steps: number[],
  end: number,
  scale: Scale,
) {
  const levels = [start];
  for (const amount of steps) levels.push(levels[levels.length - 1] + amount);
  const lowest = Math.min(scale.lowest, end, ...levels);
  const highest = Math.max(scale.highest, end, ...levels);
  const span = highest - lowest;
  const at = (value: number) => ((value - lowest) / span) * 100;
  const between = (from: number, to: number): CSSProperties => ({
    left: `${at(Math.min(from, to))}%`,
    width: `${(Math.abs(to - from) / span) * 100}%`,
  });
  return {
    floor: `${at(0)}%`,
    start: between(0, start),
    steps: steps.map((_, at) => between(levels[at], levels[at + 1])),
    end: between(0, end),
  };
}

/** One line of a bridge: its name, its block on the scale, and its figure. */
function BridgeLine({
  label,
  tone,
  place,
  floor,
  figure,
  children,
}: {
  label: string;
  tone: Tone;
  place: CSSProperties;
  floor: string;
  figure: string;
  children?: ReactNode;
}) {
  const linked = useLinkedAmount(label, tone);
  return (
    <li
      {...linked}
      className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_5rem] items-center gap-x-3 rounded-sm"
    >
      <span className="text-sm leading-tight font-semibold">{label}</span>{" "}
      <span className="relative h-4">
        <hr
          aria-orientation="vertical"
          className="absolute -inset-y-1 m-0 h-auto border-0 border-l-2 border-dotted border-muted-foreground/60"
          style={{ left: floor }}
        />
        <span
          data-bar
          className={`absolute inset-y-0 rounded-sm ${edged} transition-[left,width] duration-200 motion-reduce:transition-none`}
          style={{ ...place, ...faceOf(tone) }}
        />
      </span>
      <span className="text-right font-semibold tabular-nums">{figure}</span>
      {children && (
        <>
          {" "}
          <span className="col-span-2 col-start-1 flex flex-wrap gap-x-4 pb-0.5 text-xs leading-tight text-muted-foreground">
            {children}
          </span>
        </>
      )}
    </li>
  );
}

/** One amount a bridge's step is made of, written small beneath it. */
function Part({
  label,
  amount,
  sharesFigure,
}: Named & { sharesFigure: boolean }) {
  const linked = useLinkedAmount(label);
  return (
    <span {...linked} className="rounded-sm">
      {label}
      {!sharesFigure && (
        <>
          {" "}
          <span className="tabular-nums">{written(amount)}</span>
        </>
      )}
    </span>
  );
}

/** A step's figure, with its plus for money in or its minus for money out. */
const withItsSign = (amount: unknown) =>
  `${(asFigure(amount) ?? 0) > 0 ? "+" : ""}${written(amount)}`;

function bridgeView(api: typeof BridgeApi) {
  return createComponentImplementation(api, ({ props }) => {
    const dateId = useId();
    const { start, steps, end } = props;
    const endsBelowZero = (asFigure(end.amount) ?? 0) < 0;
    const place = onTheBridge(
      asFigure(start.amount) ?? 0,
      steps.map((step) => asFigure(step.amount) ?? 0),
      asFigure(end.amount) ?? 0,
      props,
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
          className="flex flex-col gap-1"
        >
          <BridgeLine
            label={start.label}
            tone={start.tone}
            place={place.start}
            floor={place.floor}
            figure={written(start.amount)}
          />
          {steps.map((step, at) => (
            <BridgeLine
              key={step.label}
              label={step.label}
              tone={step.tone}
              place={place.steps[at]}
              floor={place.floor}
              figure={withItsSign(step.amount)}
            >
              {step.parts?.map((part, partAt) => (
                <Fragment key={part.label}>
                  {partAt > 0 && " "}
                  <Part
                    {...part}
                    sharesFigure={
                      api === ItemisedBridgeApi &&
                      step.parts?.length === 1 &&
                      typeof step.amount === "number" &&
                      typeof part.amount === "number" &&
                      step.amount === part.amount
                    }
                  />
                </Fragment>
              ))}
            </BridgeLine>
          ))}
          <BridgeLine
            label={end.label}
            tone={end.tone}
            place={place.end}
            floor={place.floor}
            figure={written(end.amount)}
          >
            {endsBelowZero && (end.belowZero ?? "below zero")}
          </BridgeLine>
        </ol>
      </figure>
    );
  });
}

/** One of the cases side by side, named above it. */
function Case({ label, children }: { label: string; children: ReactNode }) {
  const labelId = useId();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a case is a named group of blocks, not of form fields
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex min-h-0 min-w-0 flex-col gap-2"
    >
      <p id={labelId} className="font-medium">
        {label}
      </p>
      {children}
    </div>
  );
}

/** Keeps how far each block reaches, and tells it apart from no change. */
function withReach(
  reaches: ReadonlyMap<string, Scale>,
  key: string,
  reach: Scale | undefined,
) {
  const before = reaches.get(key);
  if (before?.lowest === reach?.lowest && before?.highest === reach?.highest) {
    return reaches;
  }
  const after = new Map(reaches);
  if (reach) after.set(key, reach);
  else after.delete(key);
  return after;
}

const SideBySide = createComponentImplementation(
  SideBySideApi,
  ({ props, buildChild }) => {
    const [reaches, setReaches] = useState<ReadonlyMap<string, Scale>>(
      new Map(),
    );
    const reach = useCallback(
      (key: string, reached: Scale | undefined) =>
        setReaches((before) => withReach(before, key, reached)),
      [],
    );
    const { lowest, highest } = stretched(props, reaches.values());
    const shared = useMemo(
      () => ({ scale: { lowest, highest }, reach }),
      [lowest, highest, reach],
    );
    return (
      // As tall as its cases need, and taller where the pane has room.
      <figure className="m-0 flex min-h-72 shrink-0 grow flex-col gap-2">
        <OneScale value={shared}>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-x-6">
            {props.cases.map((each) => (
              <Case key={each.label} label={each.label}>
                {buildChild(each.child)}
              </Case>
            ))}
          </div>
        </OneScale>
        {props.note && (
          <figcaption className="text-sm text-muted-foreground">
            {props.note}
          </figcaption>
        )}
      </figure>
    );
  },
);

/** One link: an amount, and the amounts it lands on elsewhere. */
function LinkLine({ label, amount, landsOn }: Named & { landsOn: string[] }) {
  const linked = useLinkedAmount(label);
  return (
    <li
      {...linked}
      className="rounded-md border border-border px-2 py-1 text-sm leading-tight"
    >
      <span className="font-semibold">{label}</span>{" "}
      <span className="font-semibold tabular-nums">{written(amount)}</span>{" "}
      <span className="text-muted-foreground">lands on</span>{" "}
      {landsOn.join(", ")}
    </li>
  );
}

const Links = createComponentImplementation(LinksApi, ({ props }) => {
  const titleId = useId();
  const block = useId();
  const lightLinks = useLightLinks();
  const changed = useWhatChanged(
    props.links.map((link) => asFigure(link.amount)),
  );
  // Each link whose number changed lights, with what it lands on. They are
  // joined into one string, so the Widget is told only when they change.
  const lit = props.links
    .flatMap((link, at) => (changed?.[at] ? [link.label, ...link.landsOn] : []))
    .join("\n");
  useEffect(() => {
    lightLinks(block, lit ? lit.split("\n") : []);
    return () => lightLinks(block, []);
  }, [lightLinks, block, lit]);

  return (
    <figure className="m-0 flex flex-col gap-1">
      <figcaption id={titleId} className="text-sm text-muted-foreground">
        {props.title}
      </figcaption>
      <ul
        // biome-ignore lint/a11y/noRedundantRoles: Safari forgets an unstyled list is a list
        role="list"
        aria-labelledby={titleId}
        className="flex flex-wrap gap-2"
      >
        {props.links.map((link) => (
          <LinkLine key={link.label} {...link} />
        ))}
      </ul>
    </figure>
  );
});

function switchView(api: typeof TwoWaySwitchApi) {
  return createComponentImplementation(api, ({ props, buildChild }) => {
    const labelId = useId();
    const name = useId();
    const { sides, setValue } = props;
    // Until one of its options is chosen, it shows the first.
    const chosen =
      sides.find((side) => side.option === props.value) ?? sides[0];
    return (
      <div className="flex shrink-0 grow flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span id={labelId} className="text-sm font-medium">
            {props.label}
          </span>
          <div
            role="radiogroup"
            aria-labelledby={labelId}
            className="inline-flex rounded-lg border border-edge p-1"
          >
            {sides.map((side) => (
              <label
                key={side.option}
                className="relative rounded-md px-3 py-1 text-sm font-semibold text-muted-foreground transition-colors duration-150 has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary motion-reduce:transition-none"
              >
                <input
                  type="radio"
                  name={name}
                  value={side.option}
                  checked={side === chosen}
                  onChange={() => setValue(side.option)}
                  className={
                    api === MarkedSwitchApi
                      ? "mr-1 cursor-pointer accent-primary"
                      : "absolute inset-0 m-0 cursor-pointer opacity-0"
                  }
                />
                {side.option}
              </label>
            ))}
          </div>
        </div>
        {buildChild(chosen.child)}
      </div>
    );
  });
}

/** Keeps a typed amount to the slider's range and step. */
function keptTo(amount: number, min: number, max: number, step: number) {
  const steps = Math.round((Math.min(max, Math.max(min, amount)) - min) / step);
  return Math.min(max, Number((min + steps * step).toFixed(10)));
}

/**
 * The tone of what a slider moves: the one tone of the blocks bound to its
 * amount, wherever the Widget draws them. A slider that moves no block, or
 * blocks of several tones, has none.
 */
function toneMovedBy(
  bound: unknown,
  pieces: Iterable<{ properties: Record<string, unknown> }>,
): Tone | undefined {
  const path =
    typeof bound === "object" && bound !== null && "@path" in bound
      ? bound["@path"]
      : undefined;
  if (typeof path !== "string") return undefined;
  const tones = new Set<Tone>();
  // A block names its tone, or takes the tone of the claim or step it is in.
  const look = (value: unknown, tone?: Tone) => {
    if (Array.isArray(value)) {
      for (const item of value) look(item, tone);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    const own = "tone" in value && isTone(value.tone) ? value.tone : tone;
    const amount = "amount" in value ? value.amount : undefined;
    if (
      own &&
      typeof amount === "object" &&
      amount !== null &&
      "@path" in amount &&
      amount["@path"] === path
    ) {
      tones.add(own);
    }
    for (const inner of Object.values(value)) look(inner, own);
  };
  for (const { properties } of pieces) look(properties);
  return tones.size === 1 ? [...tones][0] : undefined;
}

const AmountSlider = createComponentImplementation(
  AmountSliderApi,
  ({ props, context }) => {
    const id = useId();
    const { label, min, max, step, setValue } = props;
    const value = asFigure(props.value) ?? min;
    const linked = useLinkedAmount(label);
    const tone = toneMovedBy(
      context.componentModel.properties.value,
      context.surfaceComponents.values,
    );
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
          // A slider that moves one block shows that block's colour; any other is ink.
          style={{
            accentColor: tone ? `var(--tone-${tone})` : "var(--primary)",
          }}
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
          className="w-24 rounded-md border border-edge bg-background px-2 py-1 text-right tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
  [
    WidgetFrame,
    stackView(BlockStacksApi),
    stackView(LedgerStacksApi),
    PaymentSplit,
    StepDown,
    bridgeView(BridgeApi),
    bridgeView(ItemisedBridgeApi),
    SideBySide,
    Links,
    switchView(TwoWaySwitchApi),
    switchView(MarkedSwitchApi),
    AmountSlider,
    AskChatbot,
  ],
  financeRuleFunctions,
);
