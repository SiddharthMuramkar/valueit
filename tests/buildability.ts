// The buildability gate's checks on one Widget brief. The brief is built the
// way the scripted stand-in builds a brief it has nothing hand-written for,
// and its Widget must pass the Widget check, show the figures its Plan states
// for its first setting with the places after the point the Plan writes them
// with, and keep every finance rule's call within A2UI's five calls deep.
// Each problem names the amount, and the whole names the Plan and the Widget,
// so whoever writes a Plan learns which brief cannot be built and why.

import { MAX_FUNC_CALL_DEPTH } from "@a2ui/web_core/v1_0";
import {
  mostDecimalsShown,
  widgetFromBrief,
} from "@/ai-services/scripted-from-plan";
import {
  agreesAtDecimalsWritten,
  readFigure,
  writeFigure,
} from "@/lesson-plans/figures";
import type { WidgetBrief } from "@/lesson-plans/read-lesson-plan";
import { nameKey } from "@/lesson-plans/work-out-figures";
import { controlsOf, piecesOf, startingAmounts } from "@/widgets/amounts";
import type { ShownAs } from "@/widgets/blocks/shared-schema";
import type { WidgetMessages } from "@/widgets/building-blocks";
import { runFinanceRule } from "@/widgets/finance-rules";
import { checkReply } from "@/widgets/widget-reply";

/**
 * Why the Widget brief of the Plan at `where` cannot be built, naming the
 * Plan, the Widget and each amount, or nothing when it can.
 */
export function whyItCannotBeBuilt(where: string, brief: WidgetBrief) {
  const problems = problemsBuilding(brief);
  if (problems.length === 0) return undefined;
  return `${where}, ${brief.id} · ${brief.title}:\n${problems.map((problem) => `  ${problem}`).join("\n")}`;
}

/** What is wrong with the Widget built from a brief, one line each, naming the amount. */
export function problemsBuilding(brief: WidgetBrief): string[] {
  const built = widgetFromBrief(brief);
  if (!built.ok) return [`It cannot be built as written: ${built.problem}`];
  const checked = checkReply(
    `<a2ui-json>\n${JSON.stringify(built.messages)}\n</a2ui-json>`,
  );
  if (checked.failed) return [`It fails the Widget check: ${checked.failed}`];

  const tooDeep = callsIn([...piecesOf(built.messages).values()])
    .filter(({ deep }) => deep > MAX_FUNC_CALL_DEPTH)
    .map(
      ({ amount, deep }) =>
        `${amount} is worked out ${deep} calls deep, past A2UI's ${MAX_FUNC_CALL_DEPTH}.`,
    );
  return [
    ...tooDeep,
    ...figuresDiffering(brief, built),
    ...figuresRoundedAway(brief, built.messages),
  ];
}

/**
 * Each figure the Widget shows that a setting writes with more places after
 * the point than the Widget does: the Widget would round away what the Plan
 * states. Past the most a block writes, the Plan must round it.
 */
function figuresRoundedAway(brief: WidgetBrief, messages: WidgetMessages) {
  const shown = new Map(
    [...piecesOf(messages).values()]
      .filter(({ component }) => component === "FigureTable")
      .flatMap(({ rows, columns }) => {
        const [{ shownAs }] = columns as { shownAs: ShownAs }[];
        return (rows as { label: string }[]).map(
          ({ label }) => [nameKey(label), shownAs.decimals] as const,
        );
      }),
  );
  const mostWritten = new Map<
    string,
    { amount: string; written: string; setting: string; decimals: number }
  >();
  for (const { name, gives } of brief.settings) {
    for (const { amount, written } of gives) {
      const decimals = readFigure(written)?.decimals ?? 0;
      const key = nameKey(amount);
      if (decimals > (mostWritten.get(key)?.decimals ?? -1)) {
        mostWritten.set(key, { amount, written, setting: name, decimals });
      }
    }
  }
  return [...mostWritten].flatMap(
    ([key, { amount, written, setting, decimals }]) => {
      const places = shown.get(key);
      if (places === undefined || places >= decimals) return [];
      const why =
        places === mostDecimalsShown
          ? `, the most a FigureTable writes: round it to ${mostDecimalsShown}`
          : "";
      return [
        `The Plan writes ${amount} as ${written} for "${setting}", with ${decimals} places after the point, but the Widget writes it with ${places}${why}.`,
      ];
    },
  );
}

/**
 * Each figure the first setting states that the Widget shows, worked out from
 * the Widget's own calls once that setting's amounts are set, against what the
 * Plan states. A figure the pane had no room for is left off, and says so.
 */
function figuresDiffering(
  brief: WidgetBrief,
  { messages, leftOff }: { messages: WidgetMessages; leftOff: string[] },
) {
  const [first] = brief.settings;
  const amounts: Record<string, unknown> = startingAmounts(messages);
  const sliders = [...controlsOf(messages).values()];
  const problems: string[] = [];
  for (const { amount, value } of first.sets) {
    const slider = sliders.find(
      ({ label }) => nameKey(label) === nameKey(amount),
    );
    if (slider) amounts[slider.amount] = value;
    else problems.push(`${amount} has no slider to set for "${first.name}".`);
  }
  const rows = new Map(
    [...piecesOf(messages).values()]
      .filter(({ component }) => component === "FigureTable")
      .flatMap(({ rows }) => rows as { label: string; amounts: unknown[] }[])
      .map(({ label, amounts: [shown] }) => [nameKey(label), shown]),
  );
  const left = new Set(leftOff.map(nameKey));
  for (const { amount, written } of first.gives) {
    if (left.has(nameKey(amount))) continue;
    if (!rows.has(nameKey(amount))) {
      problems.push(`${amount} is neither shown nor said to be left off.`);
      continue;
    }
    const stated = readFigure(written);
    try {
      const worked = workedOut(rows.get(nameKey(amount)), amounts);
      if (stated && !agreesAtDecimalsWritten(worked, stated)) {
        problems.push(
          `The Plan says ${amount} is ${written} for "${first.name}", but the Widget works out ${writeFigure(worked, stated)}.`,
        );
      }
    } catch (error) {
      problems.push(`${amount} cannot be worked out: ${String(error)}`);
    }
  }
  return problems;
}

type Call = { "@call": string; args: { amounts: unknown[] } };

const isCall = (value: unknown): value is Call =>
  typeof value === "object" && value !== null && "@call" in value;

/** An amount as the browser works it out: a figure, a path into the data model, or a finance rule's call. */
function workedOut(amount: unknown, amounts: Record<string, unknown>): number {
  if (typeof amount === "number") return amount;
  if (isCall(amount)) {
    const inputs = amount.args.amounts.map((each) => workedOut(each, amounts));
    return runFinanceRule(amount["@call"], inputs);
  }
  const path = (amount as { "@path"?: unknown })?.["@path"];
  const value = typeof path === "string" ? amounts[path.slice(1)] : undefined;
  if (typeof value !== "number") {
    throw new Error(`${JSON.stringify(amount)} is not an amount on screen`);
  }
  return value;
}

/** How many calls an amount holds, one inside another. */
const callsDeep = (amount: unknown): number =>
  isCall(amount) ? 1 + Math.max(0, ...amount.args.amounts.map(callsDeep)) : 0;

/** Every call in the Widget that sits in no other, with the label nearest above it. */
function callsIn(
  value: unknown,
  amount = "An amount",
): { amount: string; deep: number }[] {
  if (isCall(value)) return [{ amount, deep: callsDeep(value) }];
  if (typeof value !== "object" || value === null) return [];
  const label = (value as { label?: unknown }).label;
  const named = typeof label === "string" ? label : amount;
  return Object.values(value).flatMap((inner) => callsIn(inner, named));
}
