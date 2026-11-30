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
  type Tone,
  WidgetFrameApi,
} from "./building-blocks";
import { runFinanceRule } from "./finance-rules";

const asFigure = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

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
            <li
              key={block.label}
              className={`absolute inset-x-0 rounded-sm shadow-[inset_0_2px_0_rgb(255_255_255/0.25)] transition-[bottom,top,height] duration-200 motion-reduce:transition-none ${block.belowZero ? "" : "overflow-hidden"}`}
              style={{
                ...block.place,
                backgroundColor: `var(--tone-${block.tone})`,
              }}
            >
              {/* A block below zero hangs from the floor, its words beneath it. */}
              <span
                className={`flex items-start justify-between gap-2 px-3 py-1 text-sm leading-tight ${block.belowZero ? "absolute inset-x-0 top-full" : "text-[#f6f8fd]"}`}
              >
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{block.label}</span>{" "}
                  {block.group && (
                    <span className="text-xs opacity-80">{block.group}</span>
                  )}
                </span>{" "}
                <span className="shrink-0 font-semibold tabular-nums">
                  {written(block.amount)}
                  {block.belowZero && (
                    <>
                      {" "}
                      <span className="text-xs font-normal">below zero</span>
                    </>
                  )}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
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
      <div className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] items-center gap-x-4">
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
  [WidgetFrame, BlockStacks, AmountSlider, AskChatbot],
  financeRuleFunctions,
);
