import { MAX_FUNC_CALL_DEPTH } from "@a2ui/web_core/v1_0";
import { readFigure } from "@/lesson-plans/figures";
import {
  type Control,
  readLessonPlan,
  type WidgetBrief,
} from "@/lesson-plans/read-lesson-plan";
import { evaluate, nameKey } from "@/lesson-plans/work-out-figures";
import { FigureTableApi } from "@/widgets/blocks/figure-table/api";
import { type ShownAs, shownAs } from "@/widgets/blocks/shared-schema";
import {
  buildingBlocksId,
  childRows,
  rowsTakenBy,
  type WidgetMessages,
  widgetPaneRows,
} from "@/widgets/building-blocks";
import type { FinanceRuleName } from "@/widgets/finance-rules";

// The Widget the scripted stand-in builds from a Widget brief it has nothing
// hand-written for, so a Lesson of any Topic opens beside a Widget that follows
// its own Plan. It is built the way the Chatbot is told to build one: an
// AmountSlider for each amount the Student can change, with the brief's range,
// step and start; a TwoWaySwitch for each switch; each fixed amount a plain
// number; and each worked-out amount a call to its finance rule, with the
// amounts in the order the brief's table gives them and a named amount above
// it written in place as that amount's own call. What it shows is the figures
// the brief's first setting names, in a FigureTable, each written the way the
// Plan writes it. Where the Widget pane's ten rows cannot hold every figure,
// slider and switch, the first setting's figures come first, then the sliders
// it moves, and the rest are named as left off.

/** An amount as a Widget writes it: a fixed figure, a changeable amount's path, or a finance rule's call. */
type WrittenAmount =
  | number
  | { "@path": string }
  | { "@call": FinanceRuleName; args: { amounts: WrittenAmount[] } };

type Call = Extract<WrittenAmount, { "@call": string }>;

/** What the stand-in builds from a Widget brief. */
export type FromBrief =
  | {
      ok: true;
      messages: WidgetMessages;
      /** The figures it shows, by the names the brief gives them, in order. */
      shows: string[];
      /** The figures, sliders and switches the Widget pane had no room for. */
      leftOff: string[];
    }
  | {
      ok: false;
      /** Why the brief cannot be built as written, naming the amount or switch. */
      problem: string;
    };

/** The Widget brief of that id in a Lesson Plan as written, if the Plan reads and has one. */
export function briefIn(plan: string, id: string): WidgetBrief | undefined {
  const reading = readLessonPlan(plan);
  return reading.ok
    ? reading.plan.widgetBriefs.find((brief) => brief.id === id)
    : undefined;
}

/**
 * Builds the Widget for one Widget brief, on a surface named after the brief.
 * A brief with a switch that starts on neither of its options, or a
 * worked-out amount that cannot be written within A2UI's five calls deep,
 * cannot be built as written, and comes back as why, naming it.
 */
export function widgetFromBrief(brief: WidgetBrief): FromBrief {
  const sliders = brief.controls.filter((control) => control.kind === "amount");
  const switches = brief.controls.filter(
    (control) => control.kind === "switch",
  );
  const keys = keysFor(brief.controls);
  const startsAt = (control: Control) =>
    control.kind === "switch" ? control.startsAt : startOf(brief, control);

  // A switch opens on one of its two options, or the Widget check refuses it
  // with words about data model paths that say nothing of the Plan.
  const offItsOptions = switches.find(
    ({ options, startsAt }) => !options.includes(startsAt),
  );
  if (offItsOptions) {
    const { name, options, startsAt } = offItsOptions;
    return {
      ok: false,
      problem: `${name} starts at "${startsAt}", which is neither "${options[0]}" nor "${options[1]}".`,
    };
  }

  // Whether every amount fits within five calls deep does not hang on which
  // sliders the pane has room for: a path and a plain number are both no call.
  const reach = writtenAmounts(brief, (control) => ({
    "@path": `/${keys.get(control)}`,
  }));
  if (!reach.ok) return reach;

  const [first] = brief.settings;
  const setFirst = new Set(first.sets.map(({ amount }) => nameKey(amount)));
  const figures = figuresOf(brief);
  const wanted: Item[] = [
    ...figures.map((figure) => ({ kind: "figure" as const, figure })),
    ...sliders
      .filter(({ name }) => setFirst.has(nameKey(name)))
      .map((control) => ({ kind: "slider" as const, control })),
    ...sliders
      .filter(({ name }) => !setFirst.has(nameKey(name)))
      .map((control) => ({ kind: "slider" as const, control })),
    ...switches.map((control) => ({ kind: "switch" as const, control })),
  ];
  // Each in turn takes its rows if the pane still has them: the first
  // setting's figures first, so the Widget shows what the Student must see,
  // then the sliders that setting moves. A slider it moves that is left off
  // is named, and the buildability gate refuses the brief for it.
  const kept: Item[] = [];
  const leftOff: string[] = [];
  // What a piece shows does not change the rows it takes.
  const anyFigure = () => 0;
  for (const item of wanted) {
    const trial = layOut(brief, [...kept, item], keys, startsAt, anyFigure);
    if (rowsOf(trial.components) <= widgetPaneRows) kept.push(item);
    else leftOff.push(nameOf(item));
  }

  // A slider left off is fixed where it starts, as a plain number.
  const shown = new Set(
    kept.flatMap((item) => (item.kind === "slider" ? [item.control] : [])),
  );
  const { amounts } = writtenAmounts(brief, (control) =>
    shown.has(control)
      ? { "@path": `/${keys.get(control)}` }
      : startOf(brief, control),
  ) as Extract<Written, { ok: true }>;
  const { components, dataModel } = layOut(
    brief,
    kept,
    keys,
    startsAt,
    (name) => amounts.get(nameKey(name)) ?? 0,
  );
  const surfaceId = brief.id;
  return {
    ok: true,
    messages: [
      {
        version: "1.0",
        createSurface: { surfaceId, catalogId: buildingBlocksId },
      },
      { version: "1.0", updateComponents: { surfaceId, components } },
      {
        version: "1.0",
        updateDataModel: { surfaceId, path: "/", value: dataModel },
      },
    ] as WidgetMessages,
    shows: kept.flatMap((item) =>
      item.kind === "figure" ? [item.figure.name] : [],
    ),
    leftOff,
  };
}

type Slider = Extract<Control, { kind: "amount" }>;
type Switch = Extract<Control, { kind: "switch" }>;

/** A figure the first setting names, by the brief's name for it, and how the Plan writes it. */
type Figure = { name: string; shownAs: ShownAs };

type Item =
  | { kind: "slider"; control: Slider }
  | { kind: "figure"; figure: Figure }
  | { kind: "switch"; control: Switch };

const nameOf = (item: Item) =>
  item.kind === "figure" ? item.figure.name : item.control.name;

/**
 * Where a slider starts: where the brief says, or else where the first
 * setting that sets it puts it, or else at the foot of its range.
 */
function startOf(brief: WidgetBrief, control: Slider) {
  if (control.startsAt !== undefined) return control.startsAt;
  const set = brief.settings
    .flatMap(({ sets }) => sets)
    .find(({ amount }) => nameKey(amount) === nameKey(control.name));
  return set?.value ?? control.from;
}

/**
 * The name each control is held under in the data model: its words run
 * together, "Bank loan" as bankLoan, each name its own.
 */
function keysFor(controls: Control[]) {
  const keys = new Map<Control, string>();
  const taken = new Set<string>();
  for (const control of controls) {
    const words = nameKey(control.name)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f']/g, "")
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    const joined = words
      .map((word, at) =>
        at === 0 ? word : word[0].toUpperCase() + word.slice(1),
      )
      .join("");
    const base = /^[a-z]/.test(joined) ? joined : `amount${joined}`;
    let key = base;
    for (let count = 2; taken.has(key); count += 1) key = `${base}${count}`;
    taken.add(key);
    keys.set(control, key);
  }
  return keys;
}

const { maxValue } = shownAs.shape.decimals;
if (maxValue === null) {
  throw new Error("A block's shownAs must say the most decimals it writes");
}
/**
 * The most places after the point a block writes a figure with. A figure the
 * Plan writes with more is rounded to it, and the buildability gate says so.
 */
export const mostDecimalsShown = maxValue;

/**
 * The figures the brief's first setting names, each once, with its percent
 * sign as that setting writes it and as many places after the point as any
 * setting writes it with, so the Widget never rounds away a figure the Plan
 * states once the Student moves the amounts there.
 */
function figuresOf(brief: WidgetBrief): Figure[] {
  const named = new Map<string, string>(
    [...brief.controls, ...brief.amounts].map(({ name }) => [
      nameKey(name),
      name,
    ]),
  );
  const decimals = new Map<string, number>();
  for (const { amount, written } of brief.settings.flatMap(
    ({ gives }) => gives,
  )) {
    const key = nameKey(amount);
    const most = Math.max(
      decimals.get(key) ?? 0,
      readFigure(written)?.decimals ?? 0,
    );
    decimals.set(key, Math.min(most, mostDecimalsShown));
  }
  const figures = new Map<string, Figure>();
  for (const { amount, written } of brief.settings[0].gives) {
    const key = nameKey(amount);
    const figure = readFigure(written);
    if (figures.has(key) || !figure) continue;
    figures.set(key, {
      name: named.get(key) ?? amount,
      shownAs: {
        decimals: decimals.get(key) ?? 0,
        percent: figure.percent,
      },
    });
  }
  return [...figures.values()];
}

type Written =
  | { ok: true; amounts: Map<string, WrittenAmount> }
  | { ok: false; problem: string };

/**
 * Every amount the brief's table works out, as the Widget writes it, by its
 * name's key. Each is written as the table nests it where that fits within
 * A2UI's limit; where it does not, the amounts of a sum go straight into one
 * add or subtract, first at its own sum and then at every depth.
 */
function writtenAmounts(
  brief: WidgetBrief,
  changeable: (control: Slider) => WrittenAmount,
): Written {
  const amounts = new Map<string, WrittenAmount>();
  for (const control of brief.controls) {
    if (control.kind === "amount") {
      amounts.set(nameKey(control.name), changeable(control));
    }
  }
  for (const worked of brief.amounts) {
    if (worked.kind === "fixed") {
      amounts.set(nameKey(worked.name), worked.value);
      continue;
    }
    const nested = call(
      worked.rule,
      worked.from.map((input) =>
        typeof input === "number" ? input : (amounts.get(nameKey(input)) ?? 0),
      ),
    );
    const flattened = everySumAsOne(nested);
    const fits = [nested, oneSum(nested), flattened].find(
      (way) => callsDeep(way) <= MAX_FUNC_CALL_DEPTH,
    );
    if (!fits) {
      return {
        ok: false,
        problem: `working out ${worked.name} takes ${callsDeep(flattened)} finance-rule calls, one inside another, even with every sum's amounts put straight into one add or subtract, and A2UI allows ${MAX_FUNC_CALL_DEPTH}.`,
      };
    }
    amounts.set(nameKey(worked.name), fits);
  }
  return { ok: true, amounts };
}

const call = (rule: FinanceRuleName, amounts: WrittenAmount[]): Call => ({
  "@call": rule,
  args: { amounts },
});

const isCall = (amount: WrittenAmount): amount is Call =>
  typeof amount === "object" && "@call" in amount;

const isSum = (amount: WrittenAmount): amount is Call =>
  isCall(amount) &&
  (amount["@call"] === "add" || amount["@call"] === "subtract");

/** How many finance-rule calls an amount holds, one inside another. */
function callsDeep(amount: WrittenAmount): number {
  return isCall(amount)
    ? 1 + Math.max(0, ...amount.args.amounts.map(callsDeep))
    : 0;
}

/**
 * The amounts a sum adds and takes away, in order, through every add and
 * subtract inside it. A zero adds nothing, so it is dropped.
 */
function termsOf(
  amount: WrittenAmount,
  sign: 1 | -1,
  terms: { amount: WrittenAmount; sign: 1 | -1 }[] = [],
) {
  if (!isSum(amount)) {
    if (amount !== 0) terms.push({ amount, sign });
    return terms;
  }
  const [first, ...rest] = amount.args.amounts;
  termsOf(first, sign, terms);
  const restSign = amount["@call"] === "add" ? sign : (-sign as 1 | -1);
  for (const each of rest) termsOf(each, restSign, terms);
  return terms;
}

/**
 * The terms, less each amount that is both added and taken away: a fee taken
 * off and put back changes nothing, so neither need be written, and the sum
 * may then need no call of its own.
 */
function cancelled(terms: { amount: WrittenAmount; sign: 1 | -1 }[]) {
  const left = [...terms];
  for (let at = 0; at < left.length; at += 1) {
    const { amount, sign } = left[at];
    const written = JSON.stringify(amount);
    const other = left.findIndex(
      (each, later) =>
        later > at &&
        each.sign !== sign &&
        JSON.stringify(each.amount) === written,
    );
    if (other < 0) continue;
    left.splice(other, 1);
    left.splice(at, 1);
    at -= 1;
  }
  return left;
}

/**
 * A sum, and every sum inside it, as one add or subtract with the amounts
 * straight inside it, less any both added and taken away. Where it both adds
 * more than one amount and takes some away, one group goes into a subtract
 * from zero of its own, whichever leaves the fewest calls one inside another.
 */
function oneSum(amount: WrittenAmount): WrittenAmount {
  if (!isSum(amount)) return amount;
  const terms = cancelled(termsOf(amount, 1));
  const added = terms.filter(({ sign }) => sign > 0).map((term) => term.amount);
  const taken = terms.filter(({ sign }) => sign < 0).map((term) => term.amount);
  if (taken.length === 0) {
    if (added.length < 2) return added[0] ?? 0;
    return call("add", added);
  }
  if (added.length < 2) return call("subtract", [added[0] ?? 0, ...taken]);
  const fromZero = (amounts: WrittenAmount[]) =>
    call("subtract", [0, ...amounts]);
  const deepest = added.reduce<number>(
    (most, each, at) => (callsDeep(each) > callsDeep(added[most]) ? at : most),
    0,
  );
  const leading = (at: number) =>
    call("subtract", [
      added[at],
      ...taken,
      fromZero(added.filter((_, other) => other !== at)),
    ]);
  const ways = [
    call("add", [...added, fromZero(taken)]),
    leading(0),
    leading(deepest),
  ];
  return ways.reduce((best, way) =>
    callsDeep(way) < callsDeep(best) ? way : best,
  );
}

/** The amount with every sum in it, at every depth, written as one add or subtract. */
function everySumAsOne(amount: WrittenAmount): WrittenAmount {
  if (!isCall(amount)) return amount;
  return oneSum(call(amount["@call"], amount.args.amounts.map(everySumAsOne)));
}

// The most rows a FigureTable holds, read from its schema, so a built table is
// never one the block refuses. Without it each figure would quietly get a
// table of its own, so the stand-in stops instead.
const { maxLength } = FigureTableApi.schema.shape.rows._def;
if (!maxLength) {
  throw new Error("A FigureTable's schema must say the most rows it holds");
}
const rowsHeld = maxLength.value;

/**
 * The figures as the rows of FigureTables. A FigureTable writes every figure
 * in a column one way, so the figures the Plan writes one way share a table,
 * and those it writes another way get one of their own, each table holding no
 * more rows than its schema allows.
 */
function tablesOf(figures: Figure[]) {
  const ways = new Map<string, Figure[]>();
  for (const figure of figures) {
    const way = JSON.stringify(figure.shownAs);
    ways.set(way, [...(ways.get(way) ?? []), figure]);
  }
  return [...ways.values()].flatMap((written) =>
    Array.from({ length: Math.ceil(written.length / rowsHeld) }, (_, at) =>
      written.slice(at * rowsHeld, (at + 1) * rowsHeld),
    ),
  );
}

/**
 * The Widget's pieces and data model for the items kept: its FigureTables of
 * figures, then its switches, then its sliders, paired two to a row.
 */
function layOut(
  brief: WidgetBrief,
  items: Item[],
  keys: Map<Control, string>,
  startsAt: (control: Control) => number | string,
  amountOf: (name: string) => WrittenAmount,
) {
  const figures = items.flatMap((item) =>
    item.kind === "figure" ? [item.figure] : [],
  );
  const controls = brief.controls.filter((control) =>
    items.some((item) => item.kind !== "figure" && item.control === control),
  );
  // A piece's id is an identifier, as A2UI asks. Each but the frame's has an
  // underscore, which no amount's name has, so a control named "Root" or
  // "Figures" cannot give its slider the id of another piece.
  const tables = tablesOf(figures).map((rows, at) => ({
    id: `figures_${at + 1}`,
    component: "FigureTable",
    title: at === 0 ? "The figures" : "The figures, continued",
    columns: [{ heading: "Now", shownAs: rows[0].shownAs }],
    rows: rows.map(({ name }) => ({ label: name, amounts: [amountOf(name)] })),
  }));
  const switchPieces = controls.flatMap((control) =>
    control.kind === "switch"
      ? twoWaySwitch(brief, control, keys.get(control) ?? "", amountOf)
      : [],
  );
  const sliders = controls.flatMap((control) =>
    control.kind === "amount"
      ? [
          {
            id: `slider_${keys.get(control)}`,
            component: "AmountSlider",
            label: control.name,
            value: { "@path": `/${keys.get(control)}` },
            min: control.from,
            max: control.to,
            step: control.step,
          },
        ]
      : [],
  );
  const shown = [
    ...tables,
    ...switchPieces.filter(({ component }) => component === "TwoWaySwitch"),
  ];
  // Each slider in the left column beside the next: two take one row.
  const pairedWithNext = sliders.flatMap((_, at) =>
    at % 2 === 0 && at + 1 < sliders.length ? [shown.length + at + 1] : [],
  );
  const root = {
    id: "root",
    component: "Widget",
    title: brief.title,
    ...(pairedWithNext.length > 0 && { pairedWithNext }),
    children: [...shown, ...sliders].map(({ id }) => id),
  };
  return {
    components: [root, ...tables, ...switchPieces, ...sliders] as Record<
      string,
      unknown
    >[],
    dataModel: Object.fromEntries(
      controls.map((control) => [keys.get(control), startsAt(control)]),
    ),
  };
}

/** A name's words, as its key writes them. */
const wordsOf = (name: string) =>
  nameKey(name)
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);

/** Whether a name holds an option's words, whole and in order: "Fee at B" holds "B" and not "A". */
function holdsOption(name: string, option: string) {
  const words = wordsOf(name);
  const wanted = wordsOf(option);
  return (
    wanted.length > 0 &&
    words.some((_, at) => wanted.every((word, i) => words[at + i] === word))
  );
}

/**
 * A switch, with a side for each option. No finance rule can work from a
 * switch, so each side shows the brief's amounts named for its option alone,
 * or, where none is, those named for neither, or for both.
 */
function twoWaySwitch(
  brief: WidgetBrief,
  control: Switch,
  key: string,
  amountOf: (name: string) => WrittenAmount,
) {
  const namedFor = (option: string) =>
    brief.amounts.filter(({ name }) =>
      control.options.every(
        (each) => holdsOption(name, each) === (each === option),
      ),
    );
  const forNeither = brief.amounts.filter(
    (amount) =>
      !control.options.some((option) => namedFor(option).includes(amount)),
  );
  const sides = control.options.map((option, at) => {
    const shows = [namedFor(option), forNeither, brief.amounts].find(
      (amounts) => amounts.length > 0,
    );
    return { option, child: `switch_${key}_${at + 1}`, shows: shows ?? [] };
  });
  return [
    {
      id: `switch_${key}`,
      component: "TwoWaySwitch",
      label: control.name,
      value: { "@path": `/${key}` },
      sides: sides.map(({ option, child }) => ({ option, child })),
    },
    ...sides.map(({ child, shows }) => ({
      id: child,
      component: "BlockStacks",
      ...scaleFor(
        brief,
        shows.map(({ name }) => name),
      ),
      // One stack for each amount, as many as BlockStacks holds, so that no
      // total adds a call above the amount's own.
      stacks: shows.slice(0, 4).map(({ kind, name }) => ({
        label: name,
        total: amountOf(name),
        blocks: [
          {
            label: name,
            amount: amountOf(name),
            tone: kind === "fixed" ? "grey" : "royal",
          },
        ],
      })),
    })),
  ];
}

/** A scale from zero, or below, to the highest the amounts reach as they start and in the Plan's settings. */
function scaleFor(brief: WidgetBrief, names: string[]) {
  const asTheyStart: WidgetBrief["settings"][number]["sets"] = [];
  const settings = [asTheyStart, ...brief.settings.map(({ sets }) => sets)];
  const reached = settings.flatMap((sets) => {
    try {
      const values = evaluate(
        brief,
        Object.fromEntries(sets.map(({ amount, value }) => [amount, value])),
      );
      return names.flatMap((name) => values.get(nameKey(name)) ?? []);
    } catch {
      // A setting the Plan check refuses gives no scale: it reports it.
      return [];
    }
  });
  const highest = Math.max(0, ...reached);
  return {
    lowest: Math.min(0, ...reached),
    highest: highest > 0 ? highest : 1,
  };
}

/** The rows of the Widget pane its pieces take, counted as the Widget check counts them. */
function rowsOf(components: Record<string, unknown>[]) {
  const byId = new Map(components.map((piece) => [piece.id, piece]));
  const rowsTaken = (id: unknown) => {
    const piece = byId.get(id);
    if (!piece) return 0;
    const { id: _, component, ...properties } = piece;
    return rowsTakenBy(String(component), properties);
  };
  const rowsFor = (id: string) => {
    const sides = (byId.get(id)?.sides ?? []) as { child: string }[];
    return (
      rowsTaken(id) + Math.max(0, ...sides.map(({ child }) => rowsTaken(child)))
    );
  };
  const root = byId.get("root") as {
    children: string[];
    pairedWithNext?: number[];
  };
  return childRows(root.children, root.pairedWithNext).reduce(
    (sum, row) => sum + Math.max(...row.map(rowsFor)),
    0,
  );
}
