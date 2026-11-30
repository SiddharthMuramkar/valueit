// The Course page's own words. The Topics, their counts and Accounting 101's
// Lesson titles come from course.ts; what is open comes from status.ts.

export const coursePage = {
  h1: "The Course",
  lead: "Five Topics, each a run of Lessons, all in a fixed order. A Lesson is planned as one sitting of about 25 minutes.",
  /** Follows the date and status.line in the opening status line. */
  /** A no-break space ties "Lesson" to its "1" so a narrow line never strands the number. */
  statusAfter: "Lesson 1's Lesson Plan is written. No Lesson is open yet.",
  accounting101: {
    about:
      "Reading a company's accounts: what it owns, owes and earns, and where its cash went.",
    example:
      "The teaching example is Maya's coffee cart, a made-up company. Real companies are planned from Lesson 4.",
  },
  state: {
    /** A Lesson's tag once its Lesson Plan is written. */
    planWritten: "Lesson Plan written",
  },
  minutesCaption:
    "Lesson 1, from its Lesson Plan: five ideas in about 25 minutes. Three end with a Test intuition.",
  provisional: {
    note: "Lesson titles not set yet",
    /** "{n}" is the Topic's Lesson count. */
    count: "about {n} Lessons",
    /** The dashed tag after the count: the count is not settled yet. */
    tag: "provisional",
  },
  /** Said under a Topic's name, by Topic key. */
  topicAbout: {
    "portfolio-management":
      "About choosing a way of investing, not about building a portfolio.",
  },
  total: "About 137 Lessons planned",
  order:
    "The Course follows the order of Aswath Damodaran's Classes and teaches in its own words.",
  sampleLink: "Go through a sample Lesson",
} as const;
