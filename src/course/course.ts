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
    provisional: false,
    classes: ["Statistics"],
    // One more than the 18 first counted: a dense Lesson was split in two
    // when it was designed, as the rule for cutting Sessions into Lessons
    // allows.
    lessonCount: 19,
    lessons: [
      "Why statistics, and what data is",
      "Samples: learning about many from a few",
      "Why bigger samples are steadier",
      "Indices and time periods: samples someone picked",
      "Testing an investing strategy",
      "The middle of the data: mean, median and mode",
      "The spread and shape of the data",
      "Distributions and the normal curve: is it real or luck?",
      "When the data is not normal: fat tails and other shapes",
      "How two things move together: correlation",
      "The best-fit line: regression",
      "Reading a regression: one share against the market",
      "Using a regression to spot cheap and dear",
      "Regression done well, and done badly",
      "Probability: the basics",
      "Updating beliefs and mapping choices",
      "Probability in markets: do winners repeat?",
      "The chance of default and of a deal",
      "Simulations: a range instead of one number",
    ],
  },
  {
    key: "fundamentals-of-finance",
    name: "Fundamentals of Finance",
    provisional: false,
    classes: ["Foundations of Finance"],
    lessonCount: 16,
    lessons: [
      "The big picture: running a business and valuing one",
      "A business as investments and funding",
      "Three kinds of cash flow: promised, leftover, conditional",
      "What risk is, and why people dislike it",
      "Measuring risk, and spreading it",
      "The risk that is left: beta",
      "Money now against money later",
      "Valuing a stream of payments",
      "Bonds: what a safe promise is worth",
      "Bonds that might not pay",
      "Valuing a share",
      "Options: the right but not the duty",
      "What an option is worth",
      "Inflation: nominal against real",
      "Interest rates: where they come from",
      "Exchange rates",
    ],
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
