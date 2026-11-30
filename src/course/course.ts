// The Course as the repo decides it: issue #13 ("How the Course breaks into
// Topics and Lessons"), spec #34 and GLOSSARY.md. The Lessons and the public
// site both read this one list. A Topic's Lesson titles match its Lesson Plans
// under docs/lesson-plans/<key>/; tests/unit/course.test.ts keeps every Topic
// with titles in step with them.

export type TopicKey =
  | "accounting-101"
  | "statistics-for-finance"
  | "fundamentals-of-finance"
  | "corporate-finance-and-valuation"
  | "portfolio-management";

export type Topic = {
  /**
   * Its address, its name in every record, and the folder of its Lesson Plans
   * under docs/lesson-plans/.
   */
  key: TopicKey;
  name: string;
  provisional: boolean;
  /** Damodaran's Classes it is built on, by his names for them. */
  classes: readonly string[];
  /** How many Lessons it has. Only a fixed Topic's count is final. */
  lessonCount: number;
  /** Its Lesson titles in order. None while the Topic is provisional. */
  lessons: readonly string[];
};

/** The five Topics, in the Course's fixed order. */
export const topics: readonly Topic[] = [
  {
    key: "accounting-101",
    name: "Accounting 101",
    provisional: false,
    classes: ["Accounting"],
    lessonCount: 12,
    lessons: [
      "What a company owns, owes and earns",
      "How profit is counted",
      'The rest of the income statement: interest, one-offs and "adjusted" profit',
      "Real income statements, from young company to old",
      "The balance sheet: what is recorded and what is missing",
      "Real balance sheets, from young company to old",
      "The cash flow statement: where the cash went",
      "Real cash flows: when profit is not cash",
      "Taxes and stock pay: where profit and cash part",
      "Leases and research: hidden debt, hidden investment",
      "Margins and returns: is it a good business?",
      "Efficiency, debt and safety: can it grow and survive?",
    ],
  },
  {
    key: "statistics-for-finance",
    name: "Statistics for Finance",
    provisional: true,
    classes: ["Statistics"],
    lessonCount: 18,
    lessons: [],
  },
  {
    key: "fundamentals-of-finance",
    name: "Fundamentals of Finance",
    provisional: true,
    classes: ["Foundations of Finance"],
    lessonCount: 16,
    lessons: [],
  },
  {
    key: "corporate-finance-and-valuation",
    name: "Corporate Finance and Valuation",
    provisional: true,
    classes: ["Corporate Finance Online", "Valuation Online"],
    lessonCount: 49,
    lessons: [],
  },
  {
    key: "portfolio-management",
    name: "Portfolio Management",
    provisional: true,
    classes: ["Investment Philosophies Online"],
    lessonCount: 42,
    lessons: [],
  },
];

/** The Topic an address or a record names, as "accounting-101". */
export function topicCalled(key: string): Topic | undefined {
  return topics.find((topic) => topic.key === key);
}

/**
 * The Lesson a page address names within its Topic, as "1" to "12" in
 * `/accounting-101/1`. A Topic without Lesson titles names none.
 */
export function lessonNumber(
  topic: Pick<Topic, "lessons">,
  inAddress: string,
): number | undefined {
  const number = Number(inAddress);
  const named = /^[1-9]\d*$/.test(inAddress);
  return named && number <= topic.lessons.length ? number : undefined;
}
