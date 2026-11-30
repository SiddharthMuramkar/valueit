import { describe, expect, test } from "vitest";
import {
  type CourseTopic,
  headerTableProblems,
  madeUpPassageProblems,
  minutesProblems,
  type PlanFile,
  planFileProblems,
  quotationProblems,
  readCoursePlans,
  runningExampleProblems,
  taughtLaterProblems,
  termsTaughtTwiceProblems,
  testIntuitionProblems,
} from "@/lesson-plans/plans-together";

// A made-up Course of two Topics, so no test depends on the real Course list.
const topics: CourseTopic[] = [
  { key: "made-up-topic", name: "Made-up Topic", lessonCount: 4 },
  { key: "later-made-up-topic", name: "Later Made-up Topic", lessonCount: 2 },
];

const minutesFor = [[], [25], [12, 13], [8, 8, 9], [6, 6, 6, 7]];

/**
 * A made-up Plan holding only the parts the checks across Plans read, one
 * idea and one Test intuition for each right answer given, with W1's lemons
 * fixed at 250. It is in Made-up Topic unless another Topic is given.
 */
function madeUpPlan(
  lesson: number,
  title: string,
  {
    topic = topics[0],
    rights = ["a", "b"],
    taught = "sales · profit",
    later = "",
    source = "Session 1, slide 6",
    holds = 'the stand\'s day; "profit is what is left"',
    passages = "`made-up/s1/slide-6`",
  }: Partial<{
    topic: CourseTopic;
    rights: string[];
    taught: string;
    later: string;
    source: string;
    holds: string;
    passages: string;
  }> = {},
) {
  const minutes = minutesFor[rights.length];
  const ideas = rights.map(
    (
      _,
      index,
    ) => `### ${index + 1}. Idea ${index + 1} (about ${minutes[index]} minutes, with Test intuition ${index + 1})

**Widget:** [W${index + 1} · Widget ${index + 1}](#w${index + 1}).

**Test intuition:** [Test intuition ${index + 1}](#test-intuition-${index + 1}).`,
  );
  const questions = rights.map(
    (
      right,
      index,
    ) => `### Test intuition ${index + 1}, after idea ${index + 1}, in W${index + 1}

**Question ${index + 1}?**

| | Answer | The mistake | What shows why |
|---|---|---|---|
${["a", "b", "c", "d"]
  .map(
    (letter) =>
      `| ${letter}${letter === right ? " ✓" : ""} | Answer ${letter}. | ${letter === right ? "" : "A mistake."} | W${index + 1} |`,
  )
  .join("\n")}`,
  );
  const briefs = rights.map(
    (_, index) => `### W${index + 1} · Widget ${index + 1}

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Lemons on day one | fixed | 250 |
| Profit | \`subtract\` | Sales, Lemons on day one |`,
  );
  return `# ${topic.name}, Lesson ${lesson}: ${title}

A made-up Plan for the checks across Plans.

| | |
|---|---|
| Topic | ${topic.name}, Lesson ${lesson} of ${topic.lessonCount} |
| Length | about 25 minutes, in one sitting |
| Test intuitions | ${rights.length} |
| Widget briefs | ${rights.length} for the Lesson, 1 more for wrong answers |

## Ideas, in order

${ideas.join("\n\n")}

## Widget briefs

${briefs.join("\n\n")}

### W${rights.length + 1} · Two stands

For a wrong answer to Test intuition 1.

## Test intuitions

${questions.join("\n\n")}

## Terms the Chatbot explains the first time they appear

${taught}
${later ? `\nNamed here but taught later. The Chatbot gives a one-line meaning only if the Student asks: ${later}\n` : ""}
## Damodaran's material behind this Lesson

| Idea | Source | What it holds | Passages |
|---|---|---|---|
| 1 | ${source} | ${holds} | ${passages} |
`;
}

const firstFile = "made-up-topic/01-a-lemonade-stand.md";
const secondFile = "made-up-topic/02-the-stands-year.md";
const first = `docs/lesson-plans/${firstFile}`;
const second = `docs/lesson-plans/${secondFile}`;

const lessonOne = madeUpPlan(1, "A lemonade stand", {
  taught: "sales · profit · stock (lemons)",
  later:
    "tax (Lesson 2) · interest (Lessons 2 and 3) · loans (Later Made-up Topic, Lesson 1)",
});
const lessonTwo = madeUpPlan(2, "The stand's year", {
  rights: ["b", "c", "d"],
  taught: "tax · the interest",
  later: "wages (Lesson 3)",
  passages: "`made-up/s1/slide-6`, `made-up/s2/slide-1`",
});

function read(...files: PlanFile[]) {
  return readCoursePlans(files, topics);
}

const course = () =>
  read(
    { path: secondFile, markdown: lessonTwo },
    { path: firstFile, markdown: lessonOne },
  );

function changed(markdown: string, from: string, to: string) {
  expect(markdown.split(from), from).toHaveLength(2);
  return markdown.replace(from, to);
}

function lineOf(markdown: string, text: string) {
  const line = markdown.split("\n").findIndex((each) => each.includes(text));
  expect(line, text).toBeGreaterThanOrEqual(0);
  return line + 1;
}

const sheetPath = "docs/running-examples/made-up-stand.json";
const sheet = (amounts: Record<string, unknown>) => ({
  path: sheetPath,
  text: JSON.stringify({ amounts }, null, 2),
});

const digest = "a".repeat(64);
const source = { path: "tests/fixtures/lesson-material.txt", digest };
const passage = (reference: string, lessons: number[], text?: string) => ({
  reference,
  kind: "slide",
  class: "Made-up Class",
  session: "Session 1",
  source: digest,
  place: { page: 6 },
  text: text ?? `Made up for tests: ${reference}.`,
  lessons,
});
const materialPath = "tests/fixtures/course-material/made-up-topic.json";
const material = (
  passages: readonly object[],
  topic = "made-up-topic",
  path = materialPath,
) => ({ path, text: JSON.stringify({ topic, passages }, null, 2) });
const madeUpMaterial = () =>
  material([
    passage("made-up/s1/slide-6", [1, 2]),
    passage("made-up/s2/slide-1", [2]),
  ]);

describe("the checks across Plans", () => {
  test("pass made-up Plans that agree with one another and with the files beside them", () => {
    const plans = course();

    expect(plans.map(({ file, lesson }) => [file, lesson])).toEqual([
      [first, 1],
      [second, 2],
    ]);
    expect([
      ...headerTableProblems(plans),
      ...minutesProblems(plans),
      ...testIntuitionProblems(plans),
      ...termsTaughtTwiceProblems(plans),
      ...taughtLaterProblems(plans, topics),
      ...runningExampleProblems(plans, sheet({ "Lemons on day one": 250 })),
      ...madeUpPassageProblems(plans, [madeUpMaterial()], source, topics),
      ...quotationProblems(plans),
      ...planFileProblems([firstFile, secondFile], topics),
    ]).toEqual([]);
  });
});

describe("the header table", () => {
  test.each([
    {
      broken: "places the Lesson in a Topic of the wrong size",
      from: "| Topic | Made-up Topic, Lesson 1 of 4 |",
      to: "| Topic | Made-up Topic, Lesson 1 of 12 |",
      problem:
        'Its header table\'s "Topic" row reads "Made-up Topic, Lesson 1 of 12". Make it "Made-up Topic, Lesson 1 of 4": its heading makes it Lesson 1, and src/course/course.ts gives Made-up Topic 4 Lessons.',
    },
    {
      broken: "miscounts the Test intuitions",
      from: "| Test intuitions | 2 |",
      to: "| Test intuitions | 3 |",
      problem:
        'Its header table says "3" Test intuitions, but the Plan has 2. Make the row "2".',
    },
    {
      broken: "does not count the Widget briefs for wrong answers apart",
      from: "| Widget briefs | 2 for the Lesson, 1 more for wrong answers |",
      to: "| Widget briefs | 3 |",
      problem:
        'Its header table\'s "Widget briefs" row reads "3", but the Plan has 3 Widget briefs, 1 of them "For a wrong answer to Test intuition N.". Make it "2 for the Lesson, 1 more for wrong answers".',
    },
    {
      broken: "gives another length",
      from: "| Length | about 25 minutes, in one sitting |",
      to: "| Length | about 40 minutes, in one sitting |",
      problem:
        'Its header table\'s "Length" row reads "about 40 minutes, in one sitting". Every Lesson is about 25 minutes: start the row "about 25 minutes".',
    },
  ])("fails a Plan whose header table $broken", ({ from, to, problem }) => {
    const markdown = changed(lessonOne, from, to);

    expect(headerTableProblems(read({ path: firstFile, markdown }))).toEqual([
      { file: first, line: lineOf(markdown, to), problem },
    ]);
  });

  test("fails a Plan whose header table lacks a row, saying what to add", () => {
    const markdown = changed(
      lessonOne,
      "| Length | about 25 minutes, in one sitting |\n",
      "",
    );

    expect(headerTableProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "| | |"),
        problem:
          'Its header table has no "Length" row. Add "| Length | about 25 minutes, in one sitting |".',
      },
    ]);
  });

  test("fails a Plan with no header table", () => {
    const markdown = changed(
      lessonOne,
      "| | |\n|---|---|\n| Topic | Made-up Topic, Lesson 1 of 4 |\n| Length | about 25 minutes, in one sitting |\n| Test intuitions | 2 |\n| Widget briefs | 2 for the Lesson, 1 more for wrong answers |\n\n",
      "",
    );

    expect(headerTableProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: 1,
        problem:
          'It has no header table under its heading. Copy Lesson 1\'s, with its "Topic", "Length", "Test intuitions" and "Widget briefs" rows.',
      },
    ]);
  });

  test("fails a Plan whose heading names another Topic than its folder's", () => {
    const markdown = changed(
      lessonOne,
      "# Made-up Topic, Lesson 1:",
      "# Later Made-up Topic, Lesson 1:",
    );

    expect(headerTableProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: 1,
        problem:
          'Its heading names the Topic "Later Made-up Topic", but the Plan is in made-up-topic/, the folder of Made-up Topic. Make the heading read "# Made-up Topic, Lesson 1: A lemonade stand", or move the Plan to its Topic\'s folder.',
      },
    ]);
  });

  test("counts Widget briefs without wrong answers plainly, and one for a wrong answer either way", () => {
    const plain = changed(
      changed(lessonOne, "For a wrong answer to Test intuition 1.", "Spare."),
      "2 for the Lesson, 1 more for wrong answers",
      "3",
    );
    const singular = changed(
      lessonOne,
      "1 more for wrong answers",
      "1 more for a wrong answer",
    );

    expect(
      headerTableProblems(read({ path: firstFile, markdown: plain })),
    ).toEqual([]);
    expect(
      headerTableProblems(read({ path: firstFile, markdown: singular })),
    ).toEqual([]);
  });
});

describe("the ideas' minutes", () => {
  test("fail an idea whose heading does not end with its minutes", () => {
    const markdown = changed(
      lessonOne,
      "### 2. Idea 2 (about 13 minutes, with Test intuition 2)",
      "### 2. Idea 2",
    );

    expect(minutesProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "### 2. Idea 2"),
        problem:
          'Idea 2\'s heading must end with its minutes in brackets, as "(about 6 minutes, with Test intuition 2)".',
      },
    ]);
  });

  // Lesson 1's ideas take 12 and 13 minutes; the first is changed to make the total.
  const takingInAll = (total: number) =>
    changed(lessonOne, "about 12 minutes", `about ${total - 13} minutes`);

  test.each([22, 28, 33])(
    "fail a Lesson whose ideas take %i minutes in all",
    (total) => {
      const markdown = takingInAll(total);

      expect(minutesProblems(read({ path: firstFile, markdown }))).toEqual([
        {
          file: first,
          line: lineOf(markdown, "## Ideas, in order"),
          problem: `Its ideas take ${total} minutes in all. Make their minutes add up to between 23 and 27, for a Lesson of about 25 minutes.`,
        },
      ]);
    },
  );

  test.each([23, 27])(
    "pass a Lesson whose ideas take %i minutes in all",
    (total) => {
      const markdown = takingInAll(total);

      expect(minutesProblems(read({ path: firstFile, markdown }))).toEqual([]);
    },
  );

  test("fail a heading that names another Test intuition than the idea leads to", () => {
    const markdown = changed(
      lessonOne,
      "(about 12 minutes, with Test intuition 1)",
      "(about 12 minutes, with Test intuition 2)",
    );

    expect(minutesProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "### 1. Idea 1"),
        problem:
          'Idea 1\'s heading says "with Test intuition 2", but its "**Test intuition:**" line leads to Test intuition 1. Make them agree.',
      },
    ]);
  });

  test("fail a heading that does not name the Test intuition its idea leads to", () => {
    const markdown = changed(
      lessonOne,
      "(about 12 minutes, with Test intuition 1)",
      "(about 12 minutes)",
    );

    expect(minutesProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "### 1. Idea 1"),
        problem:
          'Idea 1 leads to Test intuition 1: end its heading "(about 12 minutes, with Test intuition 1)".',
      },
    ]);
  });
});

describe("the Test intuitions", () => {
  test("fail a Plan with only one", () => {
    const markdown = madeUpPlan(1, "A lemonade stand", { rights: ["a"] });

    expect(testIntuitionProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "## Test intuitions"),
        problem:
          "It has 1 Test intuitions. A Lesson has two or three: add one.",
      },
    ]);
  });

  test("fail a Plan with four", () => {
    const markdown = madeUpPlan(1, "A lemonade stand", {
      rights: ["a", "b", "c", "d"],
    });

    expect(testIntuitionProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "## Test intuitions"),
        problem:
          "It has 4 Test intuitions. A Lesson has two or three: drop one.",
      },
    ]);
  });

  test("fail a Plan whose three right answers are all on one letter", () => {
    const markdown = madeUpPlan(1, "A lemonade stand", {
      rights: ["c", "c", "c"],
    });

    expect(testIntuitionProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "## Test intuitions"),
        problem:
          'All 3 of its Test intuitions have "c" as the right answer. Move one right answer to another letter, so the answers show no pattern.',
      },
    ]);
  });

  test("fail a Topic with nine written where one letter is right in more than 40%, naming each", () => {
    const plans = [
      madeUpPlan(1, "One", { rights: ["a", "b", "a"] }),
      madeUpPlan(2, "Two", { rights: ["a", "c", "d"] }),
      madeUpPlan(3, "Three", { rights: ["a", "b", "c"] }),
    ];
    const files = plans.map((markdown, index) => ({
      path: `made-up-topic/0${index + 1}-lesson.md`,
      markdown,
    }));
    const rightOnA = (index: number, nth: number) =>
      `docs/lesson-plans/${files[index].path}:${
        plans[index]
          .split("\n")
          .map((line, at) => (line.startsWith("| a ✓ |") ? at + 1 : 0))
          .filter(Boolean)[nth]
      }`;

    expect(testIntuitionProblems(read(...files))).toEqual([
      {
        file: "docs/lesson-plans/made-up-topic/",
        problem: `"a" is the right answer in 4 of the 9 Test intuitions written for Made-up Topic (44%), more than 40%. Move the right answer to another letter in some of: ${rightOnA(0, 0)} (Test intuition 1), ${rightOnA(0, 1)} (Test intuition 3), ${rightOnA(1, 0)} (Test intuition 1), ${rightOnA(2, 0)} (Test intuition 1).`,
      },
    ]);
  });

  const inTopic = (...rights: string[][]) =>
    rights.map((each, index) => ({
      path: `made-up-topic/0${index + 1}-lesson.md`,
      markdown: madeUpPlan(index + 1, `Lesson ${index + 1}`, { rights: each }),
    }));

  test("leave a Topic's letters alone while eight are written, even all on one letter", () => {
    const plans = inTopic(["a", "a"], ["a", "a"], ["a", "a"], ["a", "a"]);

    expect(testIntuitionProblems(read(...plans))).toEqual([]);
  });

  test("pass a Topic where one letter is the right answer in exactly 40%", () => {
    const plans = inTopic(
      ["a", "b", "c"],
      ["a", "b", "d"],
      ["a", "c"],
      ["a", "d"],
    );

    expect(testIntuitionProblems(read(...plans))).toEqual([]);
  });
});

describe("a term taught twice", () => {
  test.each(["Stock", "the stock", "lemons", "lemons (stock)"])(
    "fails %s taught as new after Lesson 1 taught stock (lemons)",
    (term) => {
      const markdown = changed(
        lessonTwo,
        "tax · the interest",
        `tax · ${term}`,
      );
      const plans = read(
        { path: firstFile, markdown: lessonOne },
        { path: secondFile, markdown },
      );

      expect(termsTaughtTwiceProblems(plans)).toEqual([
        {
          file: second,
          line: lineOf(markdown, `tax · ${term}`),
          problem: `"${term}" is taught as new here and in Made-up Topic, Lesson 1 (${first}:${lineOf(lessonOne, "sales · profit")}, as "stock (lemons)"). A term is taught as new in one Plan only: drop it from this paragraph, or from that one${term.includes("lemons") ? ", or, if they are different terms, change the name in brackets" : ""}.`,
        },
      ]);
    },
  );

  test("fails a term taught as new in a later Topic after an earlier Topic taught it, naming both", () => {
    const file = "later-made-up-topic/01-the-stands-loan.md";
    const markdown = madeUpPlan(1, "The stand's loan", {
      topic: topics[1],
      taught: "loan · Profit",
    });
    const plans = read(
      { path: file, markdown },
      { path: firstFile, markdown: lessonOne },
    );

    expect(termsTaughtTwiceProblems(plans)).toEqual([
      {
        file: `docs/lesson-plans/${file}`,
        line: lineOf(markdown, "loan · Profit"),
        problem: `"Profit" is taught as new here and in Made-up Topic, Lesson 1 (${first}:${lineOf(lessonOne, "sales · profit")}, as "profit"). A term is taught as new in one Plan only: drop it from this paragraph, or from that one.`,
      },
    ]);
  });

  test.each([
    {
      shared: "a symbol",
      earlier: "correlation coefficient (r) · mean (μ)",
      later: "discount rate (r) · expected return (μ)",
    },
    {
      shared: "a description",
      earlier: "dividend (a payment to owners)",
      later: "buyback (a payment to owners)",
    },
  ])(
    "passes two different terms whose names in brackets are $shared they share",
    ({ earlier, later }) => {
      const plans = read(
        {
          path: firstFile,
          markdown: changed(
            lessonOne,
            "sales · profit · stock (lemons)",
            earlier,
          ),
        },
        {
          path: "later-made-up-topic/01-the-stands-loan.md",
          markdown: madeUpPlan(1, "The stand's loan", {
            topic: topics[1],
            taught: later,
          }),
        },
      );

      expect(termsTaughtTwiceProblems(plans)).toEqual([]);
    },
  );
});

describe('"taught later" pointers', () => {
  const pointing = (later: string, topic = topics[0]) =>
    madeUpPlan(1, "Pointing", { topic, later });

  test.each([
    {
      later: "tax",
      problem:
        '"tax" must end by naming in brackets where it is taught, as "(Lesson 7)", "(Lessons 5 and 7)" or "(Fundamentals of Finance, Lesson 7)".',
    },
    {
      later: "tax (later)",
      problem:
        '"tax (later)" must end by naming in brackets where it is taught, as "(Lesson 7)", "(Lessons 5 and 7)" or "(Fundamentals of Finance, Lesson 7)".',
    },
    {
      later: "tax (Made-up Finance, Lesson 1)",
      problem:
        '"tax (Made-up Finance, Lesson 1)" names the Topic "Made-up Finance", which src/course/course.ts does not have. The Topics are Made-up Topic and Later Made-up Topic.',
    },
    {
      later: "tax (Later Made-up Topic, Lesson 3)",
      problem:
        '"tax (Later Made-up Topic, Lesson 3)" names Later Made-up Topic, Lesson 3, but src/course/course.ts gives Later Made-up Topic 2 Lessons.',
    },
    {
      later: "tax (Lessons 1 and 4)",
      problem:
        '"tax (Lessons 1 and 4)" points to Made-up Topic, Lesson 1, which does not come after this Lesson in the Course. Point it to the later Lesson that teaches it; a term an earlier Lesson taught needs no pointer.',
    },
  ])("fail $later", ({ later, problem }) => {
    const markdown = pointing(later);

    expect(
      taughtLaterProblems(read({ path: firstFile, markdown }), topics),
    ).toEqual([
      {
        file: first,
        line: lineOf(markdown, "Named here but taught later."),
        problem,
      },
    ]);
  });

  test("fail a pointer to an earlier Topic", () => {
    const markdown = pointing("tax (Made-up Topic, Lesson 4)", topics[1]);
    const file = "later-made-up-topic/01-pointing.md";

    expect(taughtLaterProblems(read({ path: file, markdown }), topics)).toEqual(
      [
        {
          file: `docs/lesson-plans/${file}`,
          line: lineOf(markdown, "Named here but taught later."),
          problem:
            '"tax (Made-up Topic, Lesson 4)" points to Made-up Topic, Lesson 4, which does not come after this Lesson in the Course. Point it to the later Lesson that teaches it; a term an earlier Lesson taught needs no pointer.',
        },
      ],
    );
  });

  test("fail a pointer to a written Lesson that does not teach the term as new", () => {
    const markdown = changed(lessonTwo, "tax · the interest", "the interest");
    const plans = read(
      { path: firstFile, markdown: lessonOne },
      { path: secondFile, markdown },
    );

    expect(taughtLaterProblems(plans, topics)).toEqual([
      {
        file: first,
        line: lineOf(lessonOne, "Named here but taught later."),
        problem: `"tax (Lesson 2)" says it is taught in Lesson 2, but ${second} does not teach "tax" as new. Add it to the first Terms paragraph of the Plan that teaches it, or point to the Lesson that does.`,
      },
    ]);
  });

  test("fail a pointer naming two terms as one, saying to give each its own entry", () => {
    const pointer = "tax and interest (Lesson 2)";
    const markdown = pointing(pointer);
    const plans = read(
      { path: firstFile, markdown },
      { path: secondFile, markdown: lessonTwo },
    );

    expect(lessonTwo).toContain("tax · the interest");
    expect(taughtLaterProblems(plans, topics)).toEqual([
      {
        file: first,
        line: lineOf(markdown, "Named here but taught later."),
        problem: `"${pointer}" says it is taught in Lesson 2, but ${second} does not teach "tax and interest" as new. Add it to the first Terms paragraph of the Plan that teaches it, or point to the Lesson that does. If it names more than one term, give each its own entry, as "mean (Lesson 4) · variance (Lesson 4)".`,
      },
    ]);
  });

  test("fail a pointer whose term shares only its name in brackets with a term the Lesson teaches", () => {
    const pointer = "discount rate (r) (Lesson 2)";
    const markdown = pointing(pointer);
    const plans = read(
      { path: firstFile, markdown },
      {
        path: secondFile,
        markdown: changed(
          lessonTwo,
          "tax · the interest",
          "correlation coefficient (r)",
        ),
      },
    );

    expect(taughtLaterProblems(plans, topics)).toEqual([
      {
        file: first,
        line: lineOf(markdown, "Named here but taught later."),
        problem: `"${pointer}" says it is taught in Lesson 2, but ${second} does not teach "discount rate (r)" as new. Add it to the first Terms paragraph of the Plan that teaches it, or point to the Lesson that does.`,
      },
    ]);
  });

  test("pass a pointer to two written Lessons when one of them teaches the term", () => {
    const plans = read(
      { path: firstFile, markdown: lessonOne },
      { path: secondFile, markdown: lessonTwo },
      {
        path: "made-up-topic/03-wages.md",
        markdown: madeUpPlan(3, "Wages", { taught: "wages" }),
      },
    );

    expect(lessonOne).toContain("interest (Lessons 2 and 3)");
    expect(taughtLaterProblems(plans, topics)).toEqual([]);
  });

  test("pass a pointer to Lessons not written yet, and one whose term a named Lesson teaches by its other name", () => {
    const markdown = changed(
      lessonTwo,
      "tax · the interest",
      "taxes (tax) · interest",
    );
    const plans = read(
      { path: firstFile, markdown: lessonOne },
      { path: secondFile, markdown },
    );

    expect(taughtLaterProblems(plans, topics)).toEqual([]);
  });
});

describe("the running example", () => {
  /** Lesson 1 with W1's row for the lemons changed, and W2's left as it is. */
  const fixingInW1 = (row: string) =>
    changed(
      lessonOne,
      "| Lemons on day one | fixed | 250 |\n| Profit | `subtract` | Sales, Lemons on day one |\n\n### W2",
      `${row}\n| Profit | \`subtract\` | Sales, Lemons on day one |\n\n### W2`,
    );

  test.each([
    {
      differs: "at another value",
      row: "| Lemons on day one | fixed | 2,500 |",
      onSheet: { "lemons on day one": 250 },
      fixedAt: "2,500",
      has: "250",
    },
    {
      differs: "under its name with a leading article",
      row: "| The lemons on day one | fixed | 2,500 |",
      onSheet: { "Lemons on day one": 250 },
      fixedAt: "2,500",
      has: "250",
    },
    {
      differs: "as a percent where the sheet has dollars",
      row: "| Lemons on day one | fixed | 250% |",
      onSheet: { "Lemons on day one": 250 },
      fixedAt: "250%",
      has: "250",
    },
  ])(
    "fails a Plan that fixes an amount on the sheet $differs",
    ({ row, onSheet, fixedAt, has }) => {
      const markdown = fixingInW1(row);
      const name = row.split(" | ")[0].slice(2);

      expect(
        runningExampleProblems(
          read({ path: firstFile, markdown }),
          sheet(onSheet),
        ),
      ).toEqual([
        {
          file: first,
          line: lineOf(markdown, row),
          problem: `W1's "${name}" is fixed at ${fixedAt}, but the running example's sheet, ${sheetPath}, has ${has}. Make it ${has}, or give a different figure a different name.`,
        },
      ]);
    },
  );

  test("fails a Plan that fixes in dollars an amount the sheet has as a percent, and passes it as a percent", () => {
    const percent = sheet({ "Lemons on day one": "250%" });

    expect(
      runningExampleProblems(course(), percent)
        .filter(({ file }) => file === first)
        .map(({ problem }) => problem),
    ).toEqual(
      ["W1", "W2"].map(
        (brief) =>
          `${brief}'s "Lemons on day one" is fixed at 250, but the running example's sheet, ${sheetPath}, has 250%. Make it 250%, or give a different figure a different name.`,
      ),
    );
    expect(
      runningExampleProblems(
        read({
          path: firstFile,
          markdown: lessonOne.replaceAll(
            "| Lemons on day one | fixed | 250 |",
            "| Lemons on day one | fixed | 250% |",
          ),
        }),
        percent,
      ),
    ).toEqual([]);
  });

  test.each(["40", "lots", null, [40]])(
    "fails a value on the sheet that is neither a number nor a percent: %j",
    (value) => {
      const sheetFile = sheet({
        "Lemons on day one": 250,
        "Cups on day one": value,
      });

      expect(runningExampleProblems(course(), sheetFile)).toEqual([
        {
          file: sheetPath,
          line: lineOf(sheetFile.text, '"Cups on day one"'),
          problem:
            '"Cups on day one" must have a number as its value, as 6000 for 6,000 dollars, or a percent in quotation marks, as "10%".',
        },
      ]);
    },
  );

  test("fails a name on the sheet twice, without case or a leading article", () => {
    const sheetFile = sheet({
      "Lemons on day one": 250,
      "The LEMONS on day one": 250,
    });

    expect(runningExampleProblems(course(), sheetFile)).toEqual([
      {
        file: sheetPath,
        line: lineOf(sheetFile.text, '"The LEMONS on day one"'),
        problem:
          '"The LEMONS on day one" is the same name as "Lemons on day one". Keep one of them.',
      },
    ]);
  });

  test("fails a sheet that is not JSON", () => {
    expect(
      runningExampleProblems(course(), { path: sheetPath, text: "{" }),
    ).toEqual([
      { file: sheetPath, problem: expect.stringMatching(/^It is not JSON: ./) },
    ]);
  });

  test("fails an amount on the sheet that no Plan uses", () => {
    const sheetFile = sheet({
      "Lemons on day one": 250,
      "Cups on day one": 40,
    });

    expect(runningExampleProblems(course(), sheetFile)).toEqual([
      {
        file: sheetPath,
        line: lineOf(sheetFile.text, '"Cups on day one"'),
        problem:
          '"Cups on day one" is on the running example\'s sheet, but no Plan fixes an amount of that name in a "Worked out by the finance rules" table. Use it under that name, or take it off the sheet.',
      },
    ]);
  });

  test("fails a sheet without its amounts", () => {
    expect(
      runningExampleProblems(course(), { path: sheetPath, text: "[]" }),
    ).toEqual([
      {
        file: sheetPath,
        problem:
          'It must hold "amounts", each amount\'s name and its value, as { "amounts": { "Maya\'s money": 6000 } }.',
      },
    ]);
  });
});

describe("the made-up passages", () => {
  const passageLine = (text: string, reference: string) =>
    lineOf(text, `"reference": "${reference}"`);

  test("fail a list whose topic is no Topic's key", () => {
    const list = material(
      [
        passage("made-up/s1/slide-6", [1, 2]),
        passage("made-up/s2/slide-1", [2]),
      ],
      "made-up",
    );

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      {
        file: materialPath,
        line: lineOf(list.text, '"topic"'),
        problem:
          'Its "topic" is "made-up", which is not a Topic\'s key. The keys, in src/course/course.ts, are made-up-topic and later-made-up-topic.',
      },
    ]);
  });

  test("fail a list named for another Topic than its own", () => {
    const path = "tests/fixtures/course-material/later-made-up-topic.json";
    const list = material(
      [
        passage("made-up/s1/slide-6", [1, 2]),
        passage("made-up/s2/slide-1", [2]),
      ],
      "made-up-topic",
      path,
    );

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      {
        file: path,
        line: lineOf(list.text, '"topic"'),
        problem:
          'Its "topic" is "made-up-topic", but the file is named later-made-up-topic.json. Name it made-up-topic.json, after its Topic.',
      },
    ]);
  });

  test("fail a passage whose text does not say it is made up", () => {
    const list = material([
      passage("made-up/s1/slide-6", [1, 2], "Profit is what is left."),
      passage("made-up/s2/slide-1", [2]),
    ]);

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      {
        file: materialPath,
        line: passageLine(list.text, "made-up/s1/slide-6"),
        problem:
          "The passage made-up/s1/slide-6's text must start \"Made up for tests:\", so no one takes it for Damodaran's words.",
      },
    ]);
  });

  test("fail a passage from another source", () => {
    const list = madeUpMaterial();

    expect(
      madeUpPassageProblems(
        course(),
        [list],
        { ...source, digest: "b".repeat(64) },
        topics,
      ).map(({ problem }) => problem),
    ).toEqual(
      ["made-up/s1/slide-6", "made-up/s2/slide-1"].map(
        (reference) =>
          `The passage ${reference}'s source must be ${"b".repeat(64)}, the digest of tests/fixtures/lesson-material.txt, which every made-up passage comes from.`,
      ),
    );
  });

  test("fail a passage no Plan of its Topic names", () => {
    const list = material([
      passage("made-up/s1/slide-6", [1, 2]),
      passage("made-up/s2/slide-1", [2]),
      passage("made-up/s9/slide-1", [1]),
    ]);

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      {
        file: materialPath,
        line: passageLine(list.text, "made-up/s9/slide-1"),
        problem:
          "The passage made-up/s9/slide-1 is named by no Plan of Made-up Topic. Take it off the list, or name it in the Passages column of the Plan that uses it.",
      },
    ]);
  });

  test("fail a passage whose Lessons are not those whose Plans name it", () => {
    const list = material([
      passage("made-up/s1/slide-6", [1]),
      passage("made-up/s2/slide-1", [2]),
    ]);

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      {
        file: materialPath,
        line: passageLine(list.text, "made-up/s1/slide-6"),
        problem:
          'The passage made-up/s1/slide-6 lists Lessons [1], but the Plans that name it are Made-up Topic\'s Lessons [1,2]. Make its "lessons" [1,2].',
      },
    ]);
  });

  const readerProblem = (problem: string) =>
    `The import cannot read it: ${problem} Write it as src/course-material/passage-list.ts reads a passage list.`;
  const referenceLines = (text: string) =>
    text
      .split("\n")
      .flatMap((line, index) =>
        line.includes('"reference"') ? [index + 1] : [],
      );

  test("fail a reference listed twice, as the import does", () => {
    const list = material([
      passage("made-up/s1/slide-6", [1, 2]),
      passage("made-up/s2/slide-1", [2]),
      passage("made-up/s1/slide-6", [1, 2]),
    ]);

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      {
        file: materialPath,
        line: referenceLines(list.text)[2],
        problem: readerProblem(
          "Passage 3 (made-up/s1/slide-6): passage 1 has the same reference.",
        ),
      },
    ]);
  });

  test("fail Lessons written as strings, as the import does", () => {
    const list = material([
      { ...passage("made-up/s1/slide-6", [1, 2]), lessons: ["1", "2"] },
      passage("made-up/s2/slide-1", [2]),
    ]);

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual(
      [1, 2].map((nth) => ({
        file: materialPath,
        line: referenceLines(list.text)[0],
        problem: readerProblem(
          `Passage 1 (made-up/s1/slide-6), lessons ${nth}: Expected number, received string.`,
        ),
      })),
    );
  });

  test("fail a list whose passages are under a misspelt key, as the import does", () => {
    const list = {
      path: materialPath,
      text: JSON.stringify(
        {
          topic: "made-up-topic",
          passage: [passage("made-up/s1/slide-6", [1, 2])],
        },
        null,
        2,
      ),
    };

    expect(madeUpPassageProblems(course(), [list], source, topics)).toEqual([
      { file: materialPath, problem: readerProblem("passages: Required.") },
      {
        file: materialPath,
        problem: readerProblem("Unrecognized key(s) in object: 'passage'."),
      },
    ]);
  });
});

describe("his words", () => {
  test.each([
    {
      as: "straight marks",
      quoted:
        '"profit is what is left once every single cost of the day is paid"',
      count: 14,
    },
    {
      as: "curly marks",
      quoted: "“profit is what is left once every cost is paid for”",
      count: 11,
    },
    {
      as: "closing marks at both ends",
      quoted: "”one two three four five six seven eight nine”",
      count: 9,
    },
    {
      as: "low and high marks",
      quoted: "„one two three four five six seven eight nine“",
      count: 9,
    },
    {
      as: "words joined by a dash",
      quoted: "“one two three four—five six seven eight nine”",
      count: 9,
    },
    {
      as: "a quotation inside it",
      quoted:
        '“he said "two words" and then four five six seven eight nine ten”',
      count: 13,
    },
    {
      as: "a quotation inside it in the same marks",
      quoted: '"one two "three four" five six seven eight nine"',
      count: 9,
    },
    {
      as: "no closing mark",
      quoted: "“one two three four five six seven eight nine",
      count: 9,
    },
  ])("fail a quotation of $count words in $as", ({ quoted, count }) => {
    const markdown = madeUpPlan(1, "A lemonade stand", {
      holds: `the stand's day; ${quoted}`,
    });

    expect(quotationProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "| 1 | Session 1, slide 6 |"),
        problem: `A quotation in "What it holds" runs to ${count} words: ${quoted}. The repository is public: quote eight of Damodaran's words or fewer, and say the rest in your own.`,
      },
    ]);
  });

  test("fail a quotation of nine words in the Source", () => {
    const quoted = '"profit is what is left after all the costs"';
    const markdown = madeUpPlan(1, "A lemonade stand", {
      source: `Session 1, slide 6, headed ${quoted}`,
    });

    expect(quotationProblems(read({ path: firstFile, markdown }))).toEqual([
      {
        file: first,
        line: lineOf(markdown, "| 1 | Session 1, slide 6, headed"),
        problem: `A quotation in "Source" runs to 9 words: ${quoted}. The repository is public: quote eight of Damodaran's words or fewer, and say the rest in your own.`,
      },
    ]);
  });

  test.each([
    '"profit is what is left after the costs"',
    '"profit" and "loss" are "two of the words he uses for it"',
    "“profit” and “loss”, then „what is left“ and ”the most honest”",
  ])("pass quotations of eight words or fewer: %s", (holds) => {
    const markdown = madeUpPlan(1, "A lemonade stand", { holds });

    expect(quotationProblems(read({ path: firstFile, markdown }))).toEqual([]);
  });
});

describe("nothing but Plans under docs/lesson-plans/", () => {
  test.each([
    {
      path: "README.md",
      problem:
        "Only Lesson Plans belong under docs/lesson-plans/, each at <topic>/<NN>-<slug>.md, as accounting-101/01-what-a-company-owns-owes-and-earns.md. Rename or move this file.",
    },
    {
      path: "made-up-topic/1-a-lemonade-stand.md",
      problem:
        "Only Lesson Plans belong under docs/lesson-plans/, each at <topic>/<NN>-<slug>.md, as accounting-101/01-what-a-company-owns-owes-and-earns.md. Rename or move this file.",
    },
    {
      path: "made-up-topic/02-the-stands-year.MD",
      problem:
        "Only Lesson Plans belong under docs/lesson-plans/, each at <topic>/<NN>-<slug>.md, as accounting-101/01-what-a-company-owns-owes-and-earns.md. Rename or move this file.",
    },
    {
      path: "made-up-topic/notes.txt",
      problem:
        "Only Lesson Plans belong under docs/lesson-plans/, each at <topic>/<NN>-<slug>.md, as accounting-101/01-what-a-company-owns-owes-and-earns.md. Rename or move this file.",
    },
    {
      path: "made-up/01-a-lemonade-stand.md",
      problem:
        "Its folder, made-up, is not a Topic's key. The keys, in src/course/course.ts, are made-up-topic and later-made-up-topic.",
    },
    {
      path: "made-up-topic/05-a-lemonade-stand.md",
      problem:
        "It is numbered 05, but Made-up Topic's Lessons run from 01 to 04.",
    },
  ])("fail $path", ({ path, problem }) => {
    expect(planFileProblems([firstFile, path], topics)).toEqual([
      { file: `docs/lesson-plans/${path}`, problem },
    ]);
  });

  test("fail two Plans for one Lesson", () => {
    expect(
      planFileProblems(
        [firstFile, "made-up-topic/01-another-stand.md", secondFile],
        topics,
      ),
    ).toEqual([
      {
        file: "docs/lesson-plans/made-up-topic/01-another-stand.md",
        problem: `It gives Made-up Topic a second Lesson 1, after ${first}. Keep one Plan for each Lesson.`,
      },
    ]);
  });
});
