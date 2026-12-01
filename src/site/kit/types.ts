// The shapes every part of the sample-Widget kit agrees on. A Widget is plain
// data: its controls, a scale, and a pure model from control values to the
// picture its kind draws.

import type { ComponentType } from "react";

export const widgetIds = [
  "balance-sheet",
  "sale-split",
  "year-step-down",
  "cash-bridge",
  "cost-or-estimate",
  "two-machines",
  "course-scale",
  "lesson-minutes",
] as const;

export type WidgetId = (typeof widgetIds)[number];

export type Kind =
  | "stacks"
  | "split"
  | "step-down"
  | "bridge"
  | "switch"
  | "side-by-side";

/**
 * A colour family in src/styles/royal.css: `--color-<series>` for the face,
 * `-top` for the lit top, `-side` for the shaded side and `-text` for words
 * about the amount. "cart" is the neutral grey.
 */
export type Series =
  | "equity"
  | "cash"
  | "machine"
  | "owes"
  | "cart"
  | "grinder"
  | "sales"
  | "costs"
  | "profit";

/** What the amounts of one Widget count. */
export type Unit = "dollars" | "lessons" | "minutes";

/** Who moved a control. */
export type MovedBy = "student" | "chatbot";

/** Where a Widget is in its "being built" entrance. */
export type BuildPhase = "plan" | "first" | "landing" | "done";

/**
 * How a Widget is laid out. "stand" stands its stacks up where its box is
 * wide enough and lies them down where it is not; "flat" lies them down at
 * any width, for a page that wants the bars.
 */
export type Lay = "stand" | "flat";

/** Control values by control key. A switch holds 0 or 1. */
export type Values = Readonly<Record<string, number>>;

/**
 * What the page knows that no control moves, as lists of numbers by key:
 * such as the Lessons of each Topic whose Lesson Plan is written. The page
 * reads it on the server, where the files are, and hands it to the model, so
 * the browser draws the same picture without reading them.
 */
export type Given = Readonly<Record<string, readonly number[]>>;

export type ControlDef = {
  key: string;
  /** What the control is called beside it. */
  label: string;
  /** The same inside a sentence: "The Chatbot set <phrase> to 0." */
  phrase: string;
  min: number;
  max: number;
  step: number;
  start: number;
  /** The value is a percent in points: 10 means 10%. */
  percent?: boolean;
  /** The colour of what it moves, for its swatch and for Terms that name it. */
  series?: Series;
  /** A two-way switch: min 0, max 1, step 1, drawn as two choices. */
  options?: readonly [string, string];
  /** The control's name in the Lesson Plan's Widget brief, for the checks. */
  planName?: string;
};

/**
 * One amount in a picture. `key` is unique within the picture. A key may
 * carry a case before a dot ("top.machine"); the part after the last dot is
 * the concept, which a Term matches in every case at once.
 */
export type Amount = {
  key: string;
  name: string;
  value: number;
  series: Series;
  /** A small label naming its group, such as "fixed asset". */
  group?: string;
  /** Words shown when the amount is below zero, instead of "below zero". */
  belowZero?: string;
};

/** A stack of blocks on one scale, listed from the floor up. */
export type Stack = {
  key: string;
  name: string;
  amounts: readonly Amount[];
  total: number;
  /** A word under the name, such as "provisional". */
  note?: string;
  /** Not real yet: drawn as a dashed plan, such as a provisional Topic. */
  plan?: boolean;
  /**
   * Drawn as one slab per unit, such as one per Lesson; the slabs `marked`
   * names, counted from 1 at the floor, carry an ink top, such as Lessons
   * with a Plan.
   */
  slabs?: { marked: readonly number[] };
  /** Words before the total, such as "about" for a provisional count. */
  totalNote?: string;
};

export type StacksPicture = {
  kind: "stacks";
  stacks: readonly Stack[];
  /** Draw an equals mark between the two stacks: they always balance. */
  equal: boolean;
  /** The day the picture shows, such as "Day one". */
  date?: string;
  /** The stacks together, when that is worth saying. */
  sum?: { name: string; value: number };
  /** Lie the stacks down as bars at any width, such as one Lesson's minutes. */
  flat?: boolean;
  /** The whole picture in words, read where it has no ledger. */
  said?: string;
};

/** One claimant's part of a split: what it put in, what it gets, and the result beside it. */
export type Share = Amount & {
  /** Who the claimant is: "Bank", "Maya". */
  who: string;
  putIn: Amount;
  beside: Amount;
};

export type SplitPicture = {
  kind: "split";
  /** The amount being shared out, such as the price the company sells for. */
  whole: Amount;
  /** In payment order: the first is paid first. */
  shares: readonly Share[];
};

/** A line of a step-down: costs carry their size, not a minus. */
export type StepLine = Amount & {
  role: "start" | "cost" | "result";
  /** One line on what a result measures. */
  note?: string;
};

export type StepDownPicture = {
  kind: "step-down";
  date?: string;
  lines: readonly StepLine[];
};

/** A step of a bridge, signed: money in above zero, money out below. */
export type BridgeStep = Amount & { parts?: readonly Amount[] };

export type BridgePicture = {
  kind: "bridge";
  start: Amount;
  steps: readonly BridgeStep[];
  end: Amount;
  /** The year's profit, which reaches the bridge through its first step. */
  profit: Amount;
  /** The balance sheets either side of the bridge. */
  sheets: { before: StacksPicture; after: StacksPicture };
};

export type SwitchPicture = {
  kind: "switch";
  /** What the switch is called, and its two choices. */
  name: string;
  options: readonly [string, string];
  chosen: 0 | 1;
  sheet: StacksPicture;
  /** Amounts beside the sheet, such as today's estimate. */
  aside?: readonly Amount[];
  /** Words on a face in place of its name, by amount key: a guess says so. */
  faces?: Readonly<Record<string, string>>;
  /** Where amounts stood at the other choice, by amount key, drawn dashed. */
  was?: Readonly<Record<string, number>>;
};

export type Case = {
  key: string;
  name: string;
  picture: StacksPicture | StepDownPicture;
  /** Amounts beside the case that are not part of its picture. */
  aside?: readonly Amount[];
  /** The amount whose base the aside amounts are measured from, as ticks. */
  tickOn?: string;
};

export type SideBySidePicture = {
  kind: "side-by-side";
  cases: readonly [Case, Case];
  /** One line under both, such as "Recorded at what it cost". */
  note?: string;
};

export type Picture =
  | StacksPicture
  | SplitPicture
  | StepDownPicture
  | BridgePicture
  | SwitchPicture
  | SideBySidePicture;

export type PictureOf<K extends Kind> = Extract<Picture, { kind: K }>;

/** A Widget of one kind. */
export type WidgetDefOf<K extends Kind> = {
  id: WidgetId;
  title: string;
  kind: K;
  unit: Unit;
  /** The top of the scale every amount is drawn on. */
  scaleMax: number;
  /** The bottom of the scale: zero, or below zero when an amount can fall that far. */
  scaleMin: number;
  /**
   * Width over height of the picture's box. `narrow` applies below 30rem;
   * left out, the narrow box takes the height of what it holds.
   */
  aspect: { wide: number; narrow?: number };
  controls: readonly ControlDef[];
  /**
   * Pure: the picture at these values, and at what the page gives it.
   * Works every figure out with the finance rules.
   */
  model: (values: Values, given?: Given) => PictureOf<K>;
  /** For the Lesson 1 Widgets: the Plan's Widget brief and every figure by the Plan's names. */
  plan?: {
    brief: string;
    figures: (values: Values) => Readonly<Record<string, number>>;
  };
};

/** A Widget of any kind. */
export type WidgetDef = { [K in Kind]: WidgetDefOf<K> }[Kind];

/** Which control a block moves when it is grabbed, and how much per unit. */
export type Grip = { control: ControlDef; gain: number };

/** The last change a Widget committed. */
export type Change = { key: string; value: number; by: MovedBy };

/** What every kind renderer receives. */
export type KindProps<K extends Kind = Kind> = {
  /** The Widget drawn, for unique ids. */
  id: WidgetId;
  /** The picture at the committed values. */
  picture: PictureOf<K>;
  /** Every amount is drawn as a fraction of max − min. */
  scale: { max: number; min: number };
  unit: Unit;
  /** Amount keys to light: from a Term, the handle, or nothing. */
  lit: ReadonlySet<string>;
  /** Amount keys whose value changed at the last commit. */
  changed: ReadonlySet<string>;
  /** Blocks that can be grabbed, by amount key, for the controls on show. */
  grips: Readonly<Record<string, Grip>>;
  /** The committed control values. */
  values: Values;
  /** Commit a control value; it is snapped to the control. */
  set: (key: string, value: number, by: MovedBy) => void;
  /** Who made the last change, or null before any. Picks the spring. */
  lastBy: MovedBy | null;
  /** The "being built" phase; "done" draws everything. */
  build: BuildPhase;
  /** Standing where there is room, or lying flat at any width. */
  lay: Lay;
};

/** One row of a ledger: every name and amount again, in words and figures. */
export type LedgerRow = {
  key: string;
  name: string;
  value: number;
  series: Series;
  note?: string;
};

export type LedgerGroup = {
  key: string;
  name?: string;
  rows: readonly LedgerRow[];
  total?: { name: string; value: number };
};

/** A figure read out after a change, such as a total. */
export type Headline = { name: string; value: number };

export type KindModule<K extends Kind = Kind> = {
  /** Draws the picture inside the Widget's fixed-ratio box. */
  Picture: ComponentType<KindProps<K>>;
  /** The ledger under the picture; left out, the kind has none. */
  ledger?: (picture: PictureOf<K>) => readonly LedgerGroup[];
  /** The figures read out to a screen reader after a change. */
  headlines: (picture: PictureOf<K>) => readonly Headline[];
};

/** What a page can do to a Widget through its ref. */
export type WidgetHandle = {
  /** Move a control. "chatbot" goes through the Chatbot's hand and says so. */
  set: (key: string, value: number, by: MovedBy) => void;
  /** Mark a control "The Chatbot is pointing here"; null clears it. */
  point: (key: string | null) => void;
  /** Light the amounts these keys name (amount, concept or control keys); [] clears. */
  highlight: (keys: readonly string[]) => void;
  /** Back to the starting values, with nothing pointed at or lit. */
  reset: () => void;
};
