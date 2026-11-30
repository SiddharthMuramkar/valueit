/** Accounting 101: the Topic, and its 12 Lessons in their fixed order. */
export const accounting101 = {
  /** Its address, and its name in every record and in `docs/lesson-plans`. */
  slug: "accounting-101",
  name: "Accounting 101",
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
} as const;

/** The Lesson a page address names, as "1" to "12" in `/accounting-101/1`. */
export function lessonNumber(inAddress: string): number | undefined {
  const number = Number(inAddress);
  const named = /^[1-9]\d*$/.test(inAddress);
  return named && number <= accounting101.lessons.length ? number : undefined;
}
