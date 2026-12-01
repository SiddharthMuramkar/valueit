// Every word a visitor reads or hears in a sample Widget: titles, amount
// names, control labels, marks and the sentences read to a screen reader.
// Names and figures follow the Lesson 1 Plan,
// docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md.

import { shared } from "@/site/content/shared";

const control = (label: string, phrase: string) => ({ label, phrase });

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The names Lesson 1 gives the cart's balance-sheet amounts. */
const sheet = {
  owns: "Owns",
  owesAndLeft: "Owes + what's left",
  cart: "Cart",
  machine: "Coffee machine",
  grinder: "Grinder",
  cash: "Cash",
  owes: "Owes the bank",
  equity: "Left for Maya",
  groups: {
    fixed: "fixed asset",
    current: "current asset",
    debt: "debt",
    equity: "equity",
  },
};

/** The names Lesson 1 gives the lines of the cart's year. */
const year = {
  sales: "Sales",
  costOfSales: "Cost of the coffee sold",
  grossProfit: "Gross profit",
  rent: "Pitch rent and permit",
  marketing: "Marketing",
  wear: "Wear",
  operatingProfit: "Operating profit",
  interest: "Interest",
  taxableIncome: "Taxable income",
  tax: "Tax",
  netIncome: "Net income",
  notes: {
    grossProfit: "How profitable is making the coffee?",
    operatingProfit: "How profitable is the business?",
    taxableIncome: "After interest, the cost of borrowing.",
    netIncome: "What is left for the owners.",
  },
};

export const words = {
  sampleLabel: shared.sampleLabel,
  belowZero: "below zero",
  overdrawn: "Overdrawn: the cart would have to borrow",
  provisional: "provisional",
  unchanged: "unchanged",
  total: "Total",
  chatbotPointing: "The Chatbot is pointing here",
  chatbotSet: (phrase: string, amount: string) =>
    `The Chatbot set ${phrase} to ${amount}.`,
  /** One figure read out: "Owns 12,000". */
  figure: (name: string, amount: string) => `${name} ${amount}`,
  /** What a screen reader hears after a change, once it settles. */
  announcement: (parts: readonly string[]) => `${parts.join(". ")}.`,
  units: {
    lessons: (n: number) => plural(n, "Lesson", "Lessons"),
    minutes: (n: number) => plural(n, "minute", "minutes"),
  },
  /** The shell around every Widget. `{name}` is filled in by the shell. */
  shell: {
    reset: "Reset",
    stepDown: "{control}, down {step}",
    stepUp: "{control}, up {step}",
    range: "from {min} to {max}, by {step} at a time",
  },

  "balance-sheet": {
    title: "The cart's balance sheet",
    date: "Day one",
    equals: "The two totals are equal: {total}.",
    ...sheet,
    controls: {
      loan: control("Bank loan", "the bank loan"),
      own: control("Maya's own money", "Maya's own money"),
      lost: control("Value lost in a breakdown", "the value lost"),
    },
  },

  "sale-split": {
    title: "Who gets paid first",
    price: "Sale price",
    bank: "The bank",
    maya: "Maya",
    bankPutIn: sheet.owes,
    mayaPutIn: sheet.equity,
    bankGets: "Bank gets",
    mayaGets: "Maya gets",
    bankLoss: "Bank's loss",
    mayaGainOrLoss: "Maya's gain or loss",
    paidIn: "Paid in",
    soldFor: "Sold for",
    // Templates: the split kind fills each {name}.
    gets: "gets {amount}",
    against: "{change} against the 6,000 she put in",
    even: "±0",
    lost: "lost {amount}",
    lostAll: "lost 6,000, and no more",
    /** Before a pick, held as a plan: the shares are not shown. */
    hidden: "gets ?",
    /** The drawing in one sentence, for a screen reader. */
    told: "Sold for {price}. First the bank, {bank} of the {loan} it is owed. Then Maya, {maya}.",
    toldOpen:
      "Sold for {price}. The bank is paid first, up to the {loan} it is owed; then Maya. Shares hidden until you pick.",
    controls: {
      loan: control("Bank loan", "the bank loan"),
      price: control("Sale price", "the sale price"),
    },
  },

  "year-step-down": {
    title: "The cart's year, line by line",
    date: "Over the year",
    ...year,
    tax: "Tax at 25%",
    notes: {
      grossProfit: "Is making the coffee profitable?",
      operatingProfit: "Is the business profitable?",
      taxableIncome: "After the cost of borrowing",
      netIncome: "What is left for Maya",
    },
    loss: "Loss",
    noTax: "0, no tax on a loss",
    /** Filled by the step-down kind: "↓ 500". */
    changed: "{arrow} {change}",
    columns: { line: "Line", amount: "Amount", change: "Change" },
    controls: {
      sales: control("Sales", "sales"),
      costOfSales: control(
        "Cost of the coffee sold",
        "the cost of the coffee sold",
      ),
      rent: control("Pitch rent and permit", "pitch rent and permit"),
      rate: control("Interest rate on the loan", "the interest rate"),
    },
  },

  "cash-bridge": {
    title: "Day one to year end",
    dayOne: "Day one",
    yearEnd: "Year end",
    cashAtStart: "Cash at the start",
    operations: "Operations",
    investing: "Investing",
    financing: "Financing",
    changeInCash: "Change in cash",
    cashAtEnd: "Cash at the end",
    netIncome: "Net income",
    /** A year's loss, as a step of the bridge, before its amount: "− Loss 1,000". */
    loss: "− Loss",
    wearAddedBack: "Wear added back",
    grinderBought: "Grinder",
    loanRepaid: "Loan repaid",
    paidToMaya: "Paid to Maya",
    ...sheet,
    controls: {
      sales: control("Sales", "sales"),
      grinder: control("Grinder's price", "the grinder's price"),
      repaid: control("Loan repaid", "the loan repaid"),
      paid: control("Paid to Maya", "the payment to Maya"),
    },
  },

  "cost-or-estimate": {
    title: "What it cost, or today's estimate",
    date: "Year end",
    switchName: "Record the coffee machine at",
    options: ["What it cost", "Today's estimate"] as const,
    estimate: "Today's estimate",
    face: "Coffee machine, today's estimate",
    /** Beside the estimate while the machine is at what it cost. */
    disabled: "Used only for today's estimate",
    ...sheet,
    controls: {
      recorded: control(
        "Record the coffee machine at",
        "the coffee machine's record",
      ),
      estimate: control(
        "Today's estimate for the coffee machine",
        "the estimate",
      ),
    },
  },

  "two-machines": {
    title: "Two carts, two machines",
    top: "Top model",
    often: "Breaks down often",
    buyerWouldPay: "A buyer would pay today",
    /** The dashed tick's words, before its price: "A buyer would pay 8,000". */
    tick: "A buyer would pay",
    note: "Recorded at what it cost",
    /** A figure the two balance sheets share, printed once. */
    both: "both",
    ...sheet,
    controls: {
      top: control(
        "A buyer's price for the top model",
        "what a buyer would pay for the top model",
      ),
      often: control(
        "A buyer's price for the machine that breaks down",
        "what a buyer would pay for the machine that breaks down often",
      ),
    },
  },

  // The Topic names are the Course's own, in src/site/content/course.ts.
  // The picture in words is said in this order: `said`, each Topic's count,
  // `written` and, for each Topic with any, how many of its Lessons have their
  // Lesson Plan written out of its count, then `noneOpen`. The counts come
  // from the Course and the Plans on disk, so none goes stale.
  "course-scale": {
    title: "The Course, to scale",
    course: "The Course",
    unit: "One block, one Lesson",
    about: "about",
    said: "The Course to scale, one block per Lesson.",
    /** "{name}" is a Topic's name and "{n}" a count of its Lessons. */
    count: "{name}, {n}.",
    /** A provisional Topic's count. */
    aboutCount: "{name}, about {n}.",
    written: "Lessons with a written Lesson Plan:",
    /**
     * After `written`: "{n}" Lessons of a Topic have a written Plan, out of its
     * "{total}". Never a bare number, which would read as a Lesson's count or
     * as Lesson {n}.
     */
    writtenCount: "{name}, {n} of {total}.",
    noneOpen: "No Lesson is open yet.",
  },

  "lesson-minutes": {
    title: "Lesson 1, about 25 minutes",
    lesson: "Lesson 1",
    ideas: [
      "A company, and who pays for it",
      "What it owns and owes on one day",
      "What it earned over the year",
      "Where the cash went",
      "The rules behind the numbers",
    ] as const,
    said: "Lesson 1 as a 25-minute bar: about 5, 6, 6, 6 and 2 minutes for its five ideas, then What to keep.",
  },
} as const;
