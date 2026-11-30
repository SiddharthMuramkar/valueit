import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { readLessonPlan } from "@/lesson-plans/read-lesson-plan";
import { workOutFigures } from "@/lesson-plans/work-out-figures";
import { financeRuleNames } from "@/widgets/finance-rules";

const lessonOne = readFileSync(
  "docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md",
  "utf8",
);

function read(markdown: string) {
  const reading = readLessonPlan(markdown);
  if (!reading.ok) {
    throw new Error(
      reading.problems
        .map(({ line, where, problem }) => `line ${line}, ${where}: ${problem}`)
        .join("\n"),
    );
  }
  return reading.plan;
}

describe("reading Lesson 1", () => {
  test("names its Topic, its place in the Topic and its title", () => {
    expect(read(lessonOne)).toMatchObject({
      topic: "Accounting 101",
      lesson: 1,
      title: "What a company owns, owes and earns",
    });
  });

  test("gives its five ideas in order, each with what must land and its Widget", () => {
    const { ideas } = read(lessonOne);

    expect(ideas.map(({ number, title }) => `${number}. ${title}`)).toEqual([
      "1. A company, and who pays for it",
      "2. What it owns and owes on one day: the balance sheet",
      "3. What it earned over the year: the income statement",
      "4. Where the cash went: the cash flow statement, and how the three connect",
      "5. The rules behind the numbers",
    ]);
    expect(ideas.map(({ widgetBrief }) => widgetBrief)).toEqual([
      "W1",
      "W2",
      "W3",
      "W4",
      "W5",
    ]);
    expect(ideas[1].mustLand[0]).toBe(
      "The balance sheet is a photo taken on one day: what the company owns (its assets) and what it owes (its liabilities) on that day.",
    );
    expect(ideas.map(({ testIntuition }) => testIntuition)).toEqual([
      undefined,
      1,
      2,
      3,
      undefined,
    ]);
  });

  test("gives its seven Widget briefs, with what can be changed and over what range", () => {
    const { widgetBriefs } = read(lessonOne);

    expect(widgetBriefs.map(({ id, title }) => `${id} · ${title}`)).toEqual([
      "W1 · Who paid for the cart",
      "W2 · The cart's balance sheet",
      "W3 · The cart's year, line by line",
      "W4 · First day to last day",
      "W5 · What it cost, or what it might sell for now",
      "W6 · Two carts, two machines",
      "W7 · Two carts, two ways of paying",
    ]);
    const [w1, w2, w3, , w5, w6, w7] = widgetBriefs;
    expect(w3.mustSee).toMatch(/^the year's income statement as a cascade/);
    expect(w3.fixedFigures).toBe(
      "Marketing 1,000. Wear 2,000. Loan 5,000. Tax: 25% of taxable income, and none when taxable income is below zero.",
    );
    expect(w3.maths).toMatch(
      /^Gross profit = sales − cost of the coffee sold\./,
    );
    expect(w3.controls).toEqual([
      {
        kind: "amount",
        name: "Sales",
        from: 20_000,
        to: 60_000,
        step: 1_000,
        startsAt: 40_000,
        percent: false,
      },
      {
        kind: "amount",
        name: "Cost of the coffee sold",
        from: 8_000,
        to: 20_000,
        step: 500,
        startsAt: 14_000,
        percent: false,
      },
      {
        kind: "amount",
        name: "Pitch rent and permit",
        from: 4_000,
        to: 12_000,
        step: 500,
        startsAt: 8_500,
        percent: false,
      },
      {
        kind: "amount",
        name: "Interest rate on the loan",
        from: 0,
        to: 20,
        step: 1,
        startsAt: 10,
        percent: true,
      },
    ]);
    expect(w1.controls.map(({ name }) => name)).toEqual([
      "Bank loan",
      "Price the company sells for",
    ]);
    expect(w2.controls.map(({ name }) => name)).toEqual([
      "Bank loan",
      "Maya's own money",
      "Value lost on the machine in a breakdown",
    ]);
    expect(w5.controls).toEqual([
      {
        kind: "switch",
        name: "Switch",
        options: ["What it cost", "Today's estimate"],
        startsAt: "What it cost",
      },
      {
        kind: "amount",
        name: "Estimate",
        from: 1_000,
        to: 8_000,
        step: 500,
        startsAt: 4_000,
        percent: false,
      },
    ]);
    expect(w7.controls).toEqual([
      {
        kind: "amount",
        name: "Loan on cart B",
        from: 0,
        to: 10_000,
        step: 1_000,
        percent: false,
      },
    ]);
    expect(
      widgetBriefs.map(({ forWrongAnswerTo }) => forWrongAnswerTo),
    ).toEqual([undefined, undefined, undefined, undefined, undefined, 1, 2]);
    expect(w6.controls).toHaveLength(1);
  });

  test("gives its three Test intuitions, each with four answers, one right, and a Widget brief for each wrong one", () => {
    const { testIntuitions } = read(lessonOne);

    expect(
      testIntuitions.map(({ number, afterIdea, widgetBrief }) => ({
        number,
        afterIdea,
        widgetBrief,
      })),
    ).toEqual([
      { number: 1, afterIdea: 2, widgetBrief: "W2" },
      { number: 2, afterIdea: 3, widgetBrief: "W3" },
      { number: 3, afterIdea: 4, widgetBrief: "W4" },
    ]);
    expect(testIntuitions[0].before).toBe(
      "Before showing it, the Chatbot sets W2's bank loan to 0.",
    );
    expect(testIntuitions[0].question).toBe(
      "Maya's company borrows 5,000 from the bank and buys a coffee machine with it. What happens to what's left for Maya?",
    );
    expect(testIntuitions[0].answers[2]).toEqual({
      letter: "c",
      text: "It stays the same. The company owns 5,000 more and owes 5,000 more.",
      right: true,
      showsWhy: { text: "W2 with the loan at 5,000.", widgetBriefs: ["W2"] },
    });
    expect(testIntuitions[0].answers[3]).toEqual({
      letter: "d",
      text: "It depends on how good the machine is.",
      right: false,
      mistake: "The balance sheet shows what things are worth.",
      showsWhy: {
        text: "W6: two machines, the same 5,000 on both balance sheets.",
        widgetBriefs: ["W6"],
      },
    });
    expect(
      testIntuitions.map(({ answers }) =>
        answers.map(
          ({ letter, right, showsWhy }) =>
            `${letter}${right ? "✓" : ""} ${showsWhy.widgetBriefs.join("+")}`,
        ),
      ),
    ).toEqual([
      ["a W2", "b W2", "c✓ W2", "d W6"],
      ["a W3", "b✓ W3", "c W7", "d W3+W4"],
      ["a W4", "b W3", "c W4", "d✓ W4"],
    ]);
  });

  test("gives the What to keep summary, the terms to explain and the references to Damodaran's material", () => {
    const { whatToKeep, terms, material } = read(lessonOne);

    expect(whatToKeep).toHaveLength(5);
    expect(whatToKeep[0]).toBe(
      "A company gets its money from owners and lenders. Lenders are promised a fixed amount and are paid first; owners get whatever is left.",
    );
    expect(terms.explained).toHaveLength(30);
    expect(terms.explained.slice(0, 2)).toEqual([
      "company",
      "owner (shareholder)",
    ]);
    expect(terms.explained.at(-1)).toBe("fair value");
    expect(terms.onlyIfAsked[0]).toEqual({
      term: "working capital",
      taughtIn: "Lessons 5 and 7",
    });
    expect(terms.onlyIfAsked).toHaveLength(6);
    expect(material.references).toHaveLength(10);
    expect(material.references[1]).toEqual({
      idea: 1,
      source: "Session 1, slide 2; video ≈0:00–1:00",
      holds:
        'the accountant\'s role: check, record, report; "an accountant is a historian"',
      passages: ["accounting/s1/slide-2", "accounting/s1/accountant-historian"],
    });
    expect(material.references.map(({ passages }) => passages.length)).toEqual([
      1, 2, 2, 2, 2, 2, 2, 2, 2, 4,
    ]);
    expect(material.links.map(({ label }) => label)).toEqual([
      "Class page",
      "Preview video",
      "Session 1 video",
      "Session 1 slides",
      "Foundations of Finance, Session 2 video",
    ]);
    expect(material.links[3].url).toBe(
      "https://pages.stern.nyu.edu/~adamodar/pdfiles/Accounting101/slides/session1.pdf",
    );
  });
});

describe("every figure Lesson 1 states comes out of the finance rules", () => {
  const brief = (id: string) => {
    const found = read(lessonOne).widgetBriefs.find((each) => each.id === id);
    if (!found) throw new Error(`Lesson 1 has no ${id}`);
    return found;
  };

  test("both balance sheets balance: 11,000 on day one and 15,500 at the year's end", () => {
    const dayOne = workOutFigures(brief("W2"));
    expect(dayOne.Owns).toBe(11_000);
    expect(dayOne["Owes + what's left"]).toBe(11_000);

    const year = workOutFigures(brief("W4"));
    expect(year["Owns on day one"]).toBe(11_000);
    expect(year["Owes + what's left on day one"]).toBe(11_000);
    expect(year["Owns at the year's end"]).toBe(15_500);
    expect(year["Owes + what's left at the year's end"]).toBe(15_500);
  });

  test("doubling the interest takes net income from 10,500 to 10,125, with operating profit unchanged at 14,500", () => {
    const year = workOutFigures(brief("W3"));
    const doubled = workOutFigures(brief("W3"), {
      "Interest rate on the loan": 20,
    });

    expect([year.Interest, doubled.Interest]).toEqual([500, 1_000]);
    expect([year["Net income"], doubled["Net income"]]).toEqual([
      10_500, 10_125,
    ]);
    expect([year["Operating profit"], doubled["Operating profit"]]).toEqual([
      14_500, 14_500,
    ]);
  });

  test("a rate of 12% gives net income of 10,425", () => {
    expect(
      workOutFigures(brief("W3"), { "Interest rate on the loan": 12 })[
        "Net income"
      ],
    ).toBe(10_425);
  });

  test("a sale at 3,000 against a 5,000 loan pays the bank 3,000 and Maya nothing", () => {
    const sale = workOutFigures(brief("W1"), {
      "Price the company sells for": 3_000,
    });

    expect(sale["Bank gets"]).toBe(3_000);
    expect(sale["Maya gets"]).toBe(0);
    expect(sale["Maya's gain or loss"]).toBe(-6_000);
  });

  test("with the grinder, the repayment and the payment to Maya at zero, cash rises by 12,500", () => {
    const year = workOutFigures(brief("W4"), {
      "Grinder's price": 0,
      "Loan repaid": 0,
      "Paid to Maya": 0,
    });

    expect(year["Change in cash"]).toBe(12_500);
    expect(year["Owns at the year's end"]).toBe(
      year["Owes + what's left at the year's end"],
    );
  });
});

describe("the Plan check", () => {
  const madeUp = readFileSync("tests/fixtures/lesson-plans/made-up.md", "utf8");

  function changed(from: string, to: string) {
    expect(madeUp.split(from)).toHaveLength(2);
    return madeUp.replace(from, to);
  }

  function lineOf(markdown: string, text: string) {
    return markdown.split("\n").findIndex((line) => line.includes(text)) + 1;
  }

  test("passes the made-up Plan as written", () => {
    expect(readLessonPlan(madeUp)).toMatchObject({ ok: true });
  });

  test("rejects a wrong figure, saying which setting states it and what the rules give", () => {
    const plan = changed("Profit 750; Tax 150", "Profit 800; Tax 150");

    expect(readLessonPlan(plan)).toEqual({
      ok: false,
      problems: [
        {
          line: lineOf(plan, "| A usual day"),
          where: 'W1 · The stand\'s day, Settings the Plan uses, "A usual day"',
          problem:
            "The Plan says Profit is 800, but the finance rules give 750.",
        },
      ],
    });
  });

  test("passes a figure on a half whichever way the Plan rounds it", () => {
    const plan = changed(
      "| Lemons | fixed | 250 |",
      "| Lemons | fixed | 252.5 |",
    )
      .replace("Profit 750; Tax 150", "Profit 747; Tax 149")
      .replace("Profit −50;", "Profit −53;");

    expect(readLessonPlan(plan)).toMatchObject({ ok: true });
  });

  test.each([
    {
      broken: "a part is missing",
      from: "## What to keep",
      to: "## What to remember",
      at: "# Made-up Topic",
      where: "The Plan",
      problem: 'It has no "## What to keep" part.',
    },
    {
      broken: "the heading does not name the Lesson",
      from: "# Made-up Topic, Lesson 1: A lemonade stand",
      to: "# A lemonade stand",
      at: "# A lemonade stand",
      where: "The Plan",
      problem: 'Its heading must read "# <Topic>, Lesson <number>: <title>".',
    },
    {
      broken: "a Test intuition has two right answers",
      from: "| b | It stays the same.",
      to: "| b ✓ | It stays the same.",
      at: "| | Answer |",
      where: "Test intuition 1",
      problem: "It must have exactly one right answer, marked ✓, not 2.",
    },
    {
      broken: "a Test intuition has three answers",
      from: "| d | It doubles. | Profit grows in step with sales. | W1 at 2,000. |\n",
      to: "",
      at: "| | Answer |",
      where: "Test intuition 1",
      problem: "It must have four answers, not 3.",
    },
    {
      broken: "an amount is worked out by a rule that does not exist",
      from: "| Profit | `subtract` |",
      to: "| Profit | `minus` |",
      at: "| Profit |",
      where: 'W1 · The stand\'s day, Worked out by the finance rules, "Profit"',
      problem: `"\`minus\`" is neither "fixed" nor a finance rule. The rules are: ${financeRuleNames.join(", ")}.`,
    },
    {
      broken: "an amount is worked out from one that is not there",
      from: "| Sales, Lemons |",
      to: "| Sales, Limes |",
      at: "| Profit |",
      where: 'W1 · The stand\'s day, Worked out by the finance rules, "Profit"',
      problem:
        '"Limes" is not something the Student can change in W1 · The stand\'s day, or an amount in a row above.',
    },
    {
      broken: "a setting moves a control past the end of its range",
      from: "| Sales 200 |",
      to: "| Sales 2,500 |",
      at: "| A slow day",
      where: 'W1 · The stand\'s day, Settings the Plan uses, "A slow day"',
      problem:
        "Sales can only be set from 0 to 2,000 in steps of 100, not to 2,500.",
    },
    {
      broken: "a control starts outside its own range",
      from: "(starts at 1,000)",
      to: "(starts at 2,500)",
      at: "- **The Student can change**",
      where: "W1 · The stand's day",
      problem:
        "Sales starts at 2,500, but runs from 0 to 2,000 in steps of 100.",
    },
    {
      broken: "a setting states a figure that cannot be read",
      from: "Profit −50;",
      to: "Profit a small loss;",
      at: "| A slow day",
      where: 'W1 · The stand\'s day, Settings the Plan uses, "A slow day"',
      problem:
        '"Profit a small loss" must be a name and a figure, such as "Bank loan 5,000".',
    },
    {
      broken: "an idea names a Widget brief that does not exist",
      from: "**Widget:** [W1 ·",
      to: "**Widget:** [W9 ·",
      at: "**Widget:**",
      where: "Idea 1",
      problem: "It names W9, but the Plan has no Widget brief W9.",
    },
    {
      broken: "a wrong answer is shown on a Widget brief that does not exist",
      from: "W1, with the lemons fixed.",
      to: "W4, with the lemons fixed.",
      at: "| c | It falls.",
      where: "Test intuition 1, answer c",
      problem: "It names W4, but the Plan has no Widget brief W4.",
    },
    {
      broken: "a Test intuition comes after an idea that does not lead to it",
      from: "**Test intuition:** [Test intuition 1](#test-intuition-1-after-idea-1-in-w1).\n\n",
      to: "",
      at: "### Test intuition 1",
      where: "Test intuition 1",
      problem:
        "It comes after idea 1, but idea 1 does not lead to Test intuition 1.",
    },
    {
      broken: "a row of Damodaran's material names no passage",
      from: " `made-up/s1/slide-6` |",
      to: " |",
      at: "| 1 | Session 1, slide 6 |",
      where: "Damodaran's material",
      problem:
        "Each row must name its passages, each in backticks, such as `accounting/s1/slide-2`.",
    },
    {
      broken: "a passage is named in a way no reference is written",
      from: "`made-up/s1/slide-6`",
      to: "`Made up, slide 6`",
      at: "| 1 | Session 1, slide 6 |",
      where: "Damodaran's material",
      problem:
        '"Made up, slide 6" is not a passage\'s reference, which is lowercase words joined by "-" and "/".',
    },
    {
      broken: "an idea rests on none of Damodaran's material",
      from: "| 1 | Session 1, slide 6 |",
      to: "| 2 | Session 1, slide 6 |",
      at: "### 1. What the stand earns",
      where: "Idea 1",
      problem:
        "It rests on none of Damodaran's material: no row of that table names idea 1.",
    },
  ])(
    "rejects a Plan where $broken, and says what and where",
    ({ from, to, at, where, problem }) => {
      const plan = changed(from, to);
      const reading = readLessonPlan(plan);

      expect(reading.ok).toBe(false);
      expect(reading.ok ? [] : reading.problems).toContainEqual({
        line: lineOf(plan, at),
        where,
        problem,
      });
    },
  );

  test("given the passages the course material holds, passes a Plan that names only those", () => {
    const held = new Set(["made-up/s1/slide-6", "made-up/s1/slide-7"]);

    expect(readLessonPlan(madeUp, held)).toMatchObject({ ok: true });
  });

  test("rejects a Plan that names a passage the course material does not hold", () => {
    const plan = changed(
      "`made-up/s1/slide-6` |",
      "`made-up/s1/slide-6`, `made-up/s1/slide-99` |",
    );

    expect(readLessonPlan(plan, new Set(["made-up/s1/slide-6"]))).toEqual({
      ok: false,
      problems: [
        {
          line: lineOf(plan, "| 1 | Session 1, slide 6 |"),
          where: "Damodaran's material",
          problem:
            "It names the passage made-up/s1/slide-99, which the course material does not hold.",
        },
      ],
    });
  });
});

describe("publishing a correction", () => {
  const sentence =
    "We showed the owner being paid first, but the bank is paid first.";
  test("reads the owner's sentence from the Plan", () => {
    expect(
      read(`${lessonOne}\n## Correction\n\n${sentence}\n`).correction,
    ).toBe(sentence);
  });

  test.each([
    "",
    "A heading without an explanation",
    "The figures were wrong. We have changed them.",
    "- A list instead.",
  ])("refuses a correction without one plain sentence (%s)", (note) => {
    const reading = readLessonPlan(`${lessonOne}\n## Correction\n\n${note}\n`);
    expect(reading).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([
        expect.objectContaining({ where: "Correction" }),
      ]),
    });
  });
});
