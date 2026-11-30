/**
 * The sample Lesson as a recording. A place in it is a part (1 to 8) and the
 * visitor's own actions inside that part; `screenOf` turns a place into what
 * the Lesson screen shows, and `move` is the only way from one place to the
 * next. Nothing here reads a clock: nothing advances by itself.
 */

export const partCount = 8;

export type PartNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type AnswerKey = "a" | "b" | "c" | "d";
export type WidgetTabId = "lesson" | "built";

/** What the visitor can do inside a part without leaving it on purpose. */
export type Act =
  | { type: "stuck" }
  | { type: "pick"; key: AnswerKey }
  | { type: "save" };

export interface Place {
  readonly part: PartNumber;
  readonly acts: readonly Act[];
}

export type Move =
  | { type: "next" }
  | { type: "previous" }
  | { type: "go"; part: PartNumber }
  | { type: "goOn" }
  | { type: "restart" }
  | { type: "act"; act: Act };

export const rightAnswer: AnswerKey = "c";
/** The wrong pick the recording itself makes, in part 6. */
export const recordedWrong: AnswerKey = "b";

/** The Chatbot's recorded lines, by where they come in the script. */
export type ChatbotLine =
  | "one"
  | "four"
  | "five"
  | "six"
  | "explainA"
  | "explainD"
  | "seven"
  | "eight";

export type Turn = { readonly id: string; readonly part: PartNumber } & (
  | { kind: "chatbot"; line: ChatbotLine; marker?: "one" | "four" }
  | { kind: "student" }
  | { kind: "thinking" }
  | { kind: "pressed" }
  | { kind: "picked"; answer: AnswerKey }
  | { kind: "save"; saved: boolean }
  | { kind: "goOn" }
  | { kind: "skipped" }
  | { kind: "divider" }
  | { kind: "keep" }
  | { kind: "ownLine"; saved: boolean }
  | { kind: "end" }
);

/** The amounts a part sets on the payment-order Widget when it is entered. */
export interface SplitAmounts {
  readonly loan: number;
  readonly price: number;
  /** "page": back to where the Widget starts; "chatbot": set by its hand. */
  readonly by: "page" | "chatbot";
}

export interface Screen {
  readonly part: PartNumber;
  /** The conversation so far, oldest first. */
  readonly turns: readonly Turn[];
  /** Where this part's own words start in `turns`. */
  readonly ownFrom: number;
  readonly tabs: readonly WidgetTabId[];
  readonly tab: WidgetTabId;
  readonly split: {
    readonly lay: "stand" | "flat";
    /** How much of the split the Chatbot has drawn while a question is open. */
    readonly drawn: "none" | "bank" | "all";
    /** Set on entering the part; null keeps the visitor's amounts. */
    readonly amounts: SplitAmounts | null;
    readonly point: "loan" | null;
  };
  /** The balance sheet "Built for you", once it exists. */
  readonly sheet: { readonly highlight: readonly string[] } | null;
  readonly test: {
    readonly picks: readonly AnswerKey[];
    readonly hint: boolean;
    readonly done: boolean;
  } | null;
  /** The visitor pressed "Save as Note" in this part. */
  readonly saved: boolean;
  /** "What to keep" is on screen. */
  readonly keep: boolean;
}

const start: SplitAmounts = { loan: 5_000, price: 11_000, by: "page" };
const question: SplitAmounts = { loan: 5_000, price: 8_000, by: "chatbot" };

export function enter(part: PartNumber): Place {
  return { part, acts: [] };
}

export const firstPlace: Place = enter(1);

function partAt(n: number): PartNumber {
  return Math.min(partCount, Math.max(1, n)) as PartNumber;
}

const picksIn = (acts: readonly Act[]): AnswerKey[] =>
  acts.flatMap((act) => (act.type === "pick" ? [act.key] : []));

/**
 * What happened around the question, in order. A part entered by its tab,
 * by Next or by Previous replays the recording's own picks.
 */
function questionLog(place: Place): readonly Act[] {
  const { part, acts } = place;
  const picks = picksIn(acts);
  if (part === 5) return acts;
  if (part === 6) {
    return picks.length > 0
      ? acts
      : [{ type: "pick", key: recordedWrong }, ...acts];
  }
  if (part === 7 && picks.includes(rightAnswer)) return acts;
  if (part >= 7) {
    return [
      { type: "pick", key: recordedWrong },
      { type: "pick", key: rightAnswer },
    ];
  }
  return [];
}

export function move(place: Place, step: Move): Place {
  const { part, acts } = place;
  switch (step.type) {
    case "next":
      return part < partCount ? enter(partAt(part + 1)) : place;
    case "previous":
      return part > 1 ? enter(partAt(part - 1)) : place;
    case "go":
      return step.part === part ? place : enter(step.part);
    case "goOn":
      return part === 7 ? enter(8) : place;
    case "restart":
      return enter(1);
    case "act":
      return act(place, step.act, acts);
  }
}

function act(place: Place, done: Act, acts: readonly Act[]): Place {
  const { part } = place;
  const open = part === 5 || part === 6;
  switch (done.type) {
    case "save":
      if (part !== 4 && part !== 8) return place;
      if (acts.some((each) => each.type === "save")) return place;
      return { part, acts: [...acts, done] };
    case "stuck":
      if (!open || acts.some((each) => each.type === "stuck")) return place;
      return { part, acts: [...acts, done] };
    case "pick": {
      if (!open) return place;
      const log = questionLog(place);
      if (picksIn(log).includes(done.key)) return place;
      const next = [...log, done];
      return done.key === rightAnswer
        ? { part: 7, acts: next }
        : { part: 6, acts: next };
    }
  }
}

/** The screen a place shows. The same place always shows the same screen. */
export function screenOf(place: Place): Screen {
  const { part, acts } = place;
  const turns: Turn[] = [];
  const add = (turn: Turn) => turns.push(turn);

  add({ id: "one", part: 1, kind: "chatbot", line: "one", marker: "one" });
  if (part >= 3) add({ id: "ask", part: 3, kind: "student" });
  if (part === 3) add({ id: "thinking", part: 3, kind: "thinking" });
  if (part >= 4) {
    add({ id: "four", part: 4, kind: "chatbot", line: "four", marker: "four" });
  }
  if (part === 4) {
    add({ id: "save-four", part: 4, kind: "save", saved: saved(acts) });
  }
  if (part >= 5) add({ id: "five", part: 5, kind: "chatbot", line: "five" });

  const log = questionLog(place);
  let wrongSoFar = 0;
  for (const each of log) {
    if (each.type === "stuck") {
      add({ id: "stuck", part: wrongSoFar > 0 ? 6 : 5, kind: "pressed" });
    } else if (each.type === "pick") {
      const right = each.key === rightAnswer;
      const at: PartNumber = right ? 7 : 6;
      if (!right) wrongSoFar += 1;
      add({
        id: `picked-${each.key}`,
        part: at,
        kind: "picked",
        answer: each.key,
      });
      add({
        id: `said-${each.key}`,
        part: at,
        kind: "chatbot",
        line: right ? "seven" : explainLine(each.key),
      });
    }
  }
  if (part === 7) add({ id: "go-on", part: 7, kind: "goOn" });
  if (part === 8) {
    add({ id: "skipped", part: 8, kind: "skipped" });
    add({ id: "divider", part: 8, kind: "divider" });
    add({ id: "eight", part: 8, kind: "chatbot", line: "eight" });
    add({ id: "keep", part: 8, kind: "keep" });
    add({ id: "own-line", part: 8, kind: "ownLine", saved: saved(acts) });
    add({ id: "end", part: 8, kind: "end" });
  }

  const own = turns.findIndex((turn) => turn.part >= part);
  const picks = picksIn(log);
  const stuck = log.some((each) => each.type === "stuck");
  const testShown = part >= 5 && part <= 7;
  const done = picks.includes(rightAnswer);

  return {
    part,
    turns,
    ownFrom: own === -1 ? turns.length - 1 : own,
    tabs: part >= 4 ? ["lesson", "built"] : ["lesson"],
    tab: part === 4 ? "built" : "lesson",
    split: {
      lay: testShown ? "flat" : "stand",
      drawn: part === 5 ? "none" : part === 6 ? "bank" : "all",
      amounts: part === 1 ? start : testShown ? question : null,
      point: testShown && stuck && !done ? "loan" : null,
    },
    sheet:
      part >= 4 ? { highlight: part === 4 ? ["cash", "equity"] : [] } : null,
    test: testShown ? { picks, hint: stuck, done } : null,
    saved: saved(acts),
    keep: part === 8,
  };
}

function saved(acts: readonly Act[]): boolean {
  return acts.some((each) => each.type === "save");
}

function explainLine(key: AnswerKey): ChatbotLine {
  if (key === "a") return "explainA";
  if (key === "d") return "explainD";
  return "six";
}
