import { home } from "@/site/content/home";
import { formatAmount } from "@/site/kit/sums/format";

/** A sentence in three pieces: the middle one is the visitor's own figure. */
export type Said = { before: string; strong: string; after: string };

/** The hero's figures: the bank loan is the only thing that moves. */
export const hero = {
  restLoan: 5_000,
  /** Cart 4,000 and Cash 2,000 never move; the loan buys the machine. */
  fixedOwns: 6_000,
  left: 6_000,
} as const;

function fill(template: string, figures: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in figures ? figures[name] : whole,
  );
}

/** Splits a template around one named figure, filling the rest. */
function around(
  template: string,
  name: string,
  figures: Record<string, string>,
): Said {
  const [before = "", after = ""] = template.split(`{${name}}`);
  return {
    before: fill(before, figures),
    strong: figures[name] ?? "",
    after: fill(after, figures),
  };
}

/**
 * What the hero's sentence says at this bank loan: the full statement at
 * rest, and after a move the change from 5,000, which the page sets in bold.
 */
export function heroSentence(loan: number): Said {
  const total = formatAmount(hero.fixedOwns + loan);
  const change = formatAmount(Math.abs(loan - hero.restLoan));
  const left = formatAmount(hero.left);
  if (loan === hero.restLoan) {
    return {
      before: fill(home.hero.result.rest, { total, left }),
      strong: "",
      after: "",
    };
  }
  const template =
    loan > hero.restLoan ? home.hero.result.up : home.hero.result.down;
  return around(template, "change", { change, total, left });
}

/** The Chatbot's badge in "One teacher", from the visitor's own price. */
export function teacherBadge(from: number): string {
  return from === 3_000
    ? home.teacher.badgeSame
    : fill(home.teacher.badge, { from: formatAmount(from) });
}

/** "0:07": the thinking clock. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** The clock's name for a screen reader, and the line once the wait ends. */
export function clockName(seconds: number): string {
  return fill(home.wait.clockName, { seconds: String(Math.floor(seconds)) });
}

export function waitAfter(seconds: number): string {
  return fill(home.wait.after, { seconds: String(Math.floor(seconds)) });
}

/** A recorded line without its first sentence, which the mark already says. */
export function withoutVerdict(line: string): string {
  return line.replace(/^(?:Not this one|Right)\.\s*/, "");
}
