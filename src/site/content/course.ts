// The Course as the repo decides it: issue #13 ("How the Course breaks into
// Topics and Lessons"), spec #34 and GLOSSARY.md. Accounting 101's titles
// match the Lesson Plans under docs/lesson-plans/accounting-101/; a unit test
// keeps them in step.

import { status } from "./status";

export type TopicKey =
  | "accounting-101"
  | "statistics-for-finance"
  | "fundamentals-of-finance"
  | "corporate-finance-and-valuation"
  | "portfolio-management";

export type Topic = {
  /** Also the folder of its Lesson Plans under docs/lesson-plans/. */
  key: TopicKey;
  name: string;
  /** How many Lessons it has. Only Accounting 101's count is fixed. */
  lessonCount: number;
  provisional: boolean;
  /** Damodaran's Classes it is built on, by his names for them. */
  classes: readonly string[];
};

/** The five Topics, in the Course's fixed order. */
export const topics: readonly Topic[] = [
  {
    key: "accounting-101",
    name: "Accounting 101",
    lessonCount: 12,
    provisional: false,
    classes: ["Accounting"],
  },
  {
    key: "statistics-for-finance",
    name: "Statistics for Finance",
    lessonCount: 18,
    provisional: true,
    classes: ["Statistics"],
  },
  {
    key: "fundamentals-of-finance",
    name: "Fundamentals of Finance",
    lessonCount: 16,
    provisional: true,
    classes: ["Foundations of Finance"],
  },
  {
    key: "corporate-finance-and-valuation",
    name: "Corporate Finance and Valuation",
    lessonCount: 49,
    provisional: true,
    classes: ["Corporate Finance Online", "Valuation Online"],
  },
  {
    key: "portfolio-management",
    name: "Portfolio Management",
    lessonCount: 42,
    provisional: true,
    classes: ["Investment Philosophies Online"],
  },
];

/** A Lesson takes about this many minutes, in one sitting. */
export const lessonMinutes = 25;

/**
 * The whole Course. Issue #13 says "about 137 Lessons, near 55 hours for a
 * Student"; 137 is the sum of the five counts, four of them provisional.
 */
export const courseSize = {
  lessonCount: topics.reduce((sum, topic) => sum + topic.lessonCount, 0),
  hours: 55,
} as const;

export type LessonTitle = { number: number; title: string };

/** Accounting 101's twelve Lessons, fixed, in order. */
export const accounting101Lessons: readonly LessonTitle[] = [
  { number: 1, title: "What a company owns, owes and earns" },
  { number: 2, title: "How profit is counted" },
  {
    number: 3,
    title:
      'The rest of the income statement: interest, one-offs and "adjusted" profit',
  },
  { number: 4, title: "Real income statements, from young company to old" },
  {
    number: 5,
    title: "The balance sheet: what is recorded and what is missing",
  },
  { number: 6, title: "Real balance sheets, from young company to old" },
  { number: 7, title: "The cash flow statement: where the cash went" },
  { number: 8, title: "Real cash flows: when profit is not cash" },
  { number: 9, title: "Taxes and stock pay: where profit and cash part" },
  {
    number: 10,
    title: "Leases and research: hidden debt, hidden investment",
  },
  { number: 11, title: "Margins and returns: is it a good business?" },
  {
    number: 12,
    title: "Efficiency, debt and safety: can it grow and survive?",
  },
];

/** Whether an invited Student can take this Accounting 101 Lesson today. */
export function isLessonOpen(lessonNumber: number): boolean {
  return status.lessonsOpen.includes(lessonNumber);
}

/** The short marks the Course page puts beside a Topic or a Lesson. */
export const courseMarks = {
  fixed: "Fixed",
  provisional: "Provisional",
  open: "Open",
  notOpenYet: "Not open yet",
} as const;
