// The Course page's own words. The Topics, their counts and their Lesson
// titles come from course.ts; what is open comes from status.ts.

export const coursePage = {
  h1: "The Course",
  lead: "Five Topics, each a run of Lessons, all in a fixed order. A Lesson is planned as one sitting of about 25 minutes.",
  /**
   * Follows the date and status.line in the opening status line. Which Lesson
   * Plans are written is read from docs/lesson-plans/ and marked on each
   * Lesson below, so this says nothing that goes stale as Plans are written.
   */
  statusAfter:
    "A Lesson whose Lesson Plan is written says so below. No Lesson is open yet.",
  /** Accounting 101's own line, after its about. */
  accounting101: {
    example:
      "The teaching example is Maya's coffee cart, a made-up company. Real companies are planned from Lesson 4.",
  },
  state: {
    planWritten: "· Lesson Plan written",
  },
  minutesCaption:
    "Lesson 1, from its Lesson Plan: five ideas in about 25 minutes. Three end with a Test intuition.",
  provisional: {
    note: "Lesson titles not set yet",
    /** "{n}" is the Topic's Lesson count. */
    count: "about {n} Lessons · provisional",
  },
  /** Said under a Topic's name, by Topic key. */
  topicAbout: {
    "accounting-101":
      "Reading a company's accounts: what it owns, owes and earns, and where its cash went.",
    "statistics-for-finance":
      "Making sense of data about markets: samples, averages and spread, how two things move together, and chance.",
    "fundamentals-of-finance":
      "The ideas every valuation rests on: risk, money now against money later, and what bonds, shares and options are worth.",
    "portfolio-management":
      "About choosing a way of investing, not about building a portfolio.",
  },
  total: "About 138 Lessons planned",
  order:
    "The Course follows the order of Aswath Damodaran's Classes and teaches in its own words.",
  sampleLink: "Go through a sample Lesson",
} as const;
