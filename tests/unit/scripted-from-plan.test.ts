import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { TeachingTurn } from "@/ai-services/ai-services";
import { changesAskedFor } from "@/ai-services/scripted-changes";
import {
  briefIn,
  type FromBrief,
  widgetFromBrief,
} from "@/ai-services/scripted-from-plan";
import { scriptedWidgets } from "@/ai-services/scripted-widgets";
import { standIn } from "@/ai-services/stand-in";
import { readLessonPlan } from "@/lesson-plans/read-lesson-plan";
import { piecesOf, startingAmounts } from "@/widgets/amounts";
import type { WidgetMessages } from "@/widgets/building-blocks";
import { checkReply } from "@/widgets/widget-reply";

const lessonOne = readFileSync(
  "docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md",
  "utf8",
);
const madeUpLesson = readFileSync(
  "tests/fixtures/lesson-plans/made-up-lesson.md",
  "utf8",
);
const lemonadeStand = readFileSync(
  "tests/fixtures/lesson-plans/made-up.md",
  "utf8",
);

/**
 * A made-up Plan of another Topic. Its briefs are numbered from W1, as every
 * Plan's are, so its W1 shares its id with Lesson 1's.
 */
const anotherTopic = (
  briefs = deposit,
) => `# Made-up Fundamentals, Lesson 1: A deposit, a year on

A made-up Plan of another Topic, for the stand-in's tests. It is not part of the Course.

## Ideas, in order

### 1. What a deposit earns (about 5 minutes)

**What the Student must understand.**

- A deposit earns interest, and money paid later is worth less today.

**Widget:** [W1](#w1).

## Widget briefs

${briefs}

## Test intuitions

## What to keep

1. Money earns interest, so money paid later is worth less today.

## Terms the Chatbot explains the first time they appear

deposit · interest · present value

## Damodaran's material behind this Lesson

| Idea | Source | What it holds | Passages |
| --- | --- | --- | --- |
| 1 | Session 1, slide 2 | interest | \`made-up/s1/slide-2\` |
`;

/** A brief whose figures the Plan writes three ways: whole, to two places, and in percent. */
const deposit = `### W1 · A deposit, a year on

- **The Student must see** the deposit, the interest it earns in a year, and what 1,000 paid in a year is worth today.
- **Fixed figures.** A year. A payment of 1,000.
- **The Student can change** the deposit, 0 to 2,000 in steps of 100 (starts at 1,000), and the interest rate, 0% to 10% in steps of 0.5% (starts at 5%).

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Years | fixed | 1 |
| Payment | fixed | 1,000 |
| Interest | \`percentage\` | Deposit, Interest rate |
| Worth in a year | \`add\` | Deposit, Interest |
| Payment worth today | \`presentValue\` | Payment, Years, Interest rate |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| As it opens | as they start | Interest 50; Worth in a year 1,050; Payment worth today 952.38; Interest rate 5% |
| At 10% | Interest rate 10% | Interest 100; Payment worth today 909.09 |`;

/** A brief of one deposit and the rows of its table, worked out from the deposit and the rate. */
const depositWith = (
  rows: string,
  gives: string,
) => `### W1 · Fees, then interest

- **The Student must see** a deposit, what is left after each fee, and the interest on what is left.
- **Fixed figures.** A fee of 1.
- **The Student can change** the deposit, 0 to 2,000 in steps of 100 (starts at 1,000), and the interest rate, 0% to 10% in steps of 0.5% (starts at 5%).

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Fee | fixed | 1 |
${rows}

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| As it opens | as they start | ${gives} |`;

/** The only brief of a Plan. */
function onlyBrief(plan: string) {
  const reading = readLessonPlan(plan);
  if (!reading.ok) throw new Error(JSON.stringify(reading.problems));
  return reading.plan.widgetBriefs[0];
}

/** A turn on a Plan, opening the idea beside one of its Widget briefs. */
const turnOn = (
  plan: string,
  widgetBrief: string,
  change: Partial<TeachingTurn> = {},
): TeachingTurn => ({
  standingRules: "Speak first.",
  plan,
  idea: { number: 1, of: 1, title: "An idea", widgetBrief },
  passages: [],
  buildingBlocks: "",
  onScreen: [],
  conversation: [],
  did: { kind: "opened" },
  search: async () => ({ outcome: "nothing found" }),
  ...change,
});

/** The stand-in's reply to a turn. */
async function replyTo(turn: TeachingTurn) {
  const { result } = await standIn.teach(turn);
  if (result.ended !== "answered") throw new Error(`It ${result.ended}`);
  return result.reply;
}

/** The Widget a reply builds, as it wrote it. */
function widgetIn(reply: string): WidgetMessages | undefined {
  const written = /<a2ui-json>\n(.*)\n<\/a2ui-json>/s.exec(reply)?.[1];
  return written === undefined ? undefined : JSON.parse(written);
}

const titleOf = (widget?: WidgetMessages) =>
  widget && piecesOf(widget).get("root")?.title;

/** Each FigureTable of a Widget: its rows' names, and how its figures are written. */
const tablesOf = (widget: WidgetMessages) =>
  [...piecesOf(widget).values()]
    .filter(({ component }) => component === "FigureTable")
    .map((table) => ({
      rows: (table.rows as { label: string }[]).map(({ label }) => label),
      shownAs: (table.columns as { shownAs: unknown }[])[0].shownAs,
    }));

/** The amounts a Widget's FigureTables write in the row of that name. */
const shownAs = (widget: WidgetMessages, name: string) =>
  [...piecesOf(widget).values()]
    .filter(({ component }) => component === "FigureTable")
    .flatMap(({ rows }) => rows as { label: string; amounts: unknown[] }[])
    .find(({ label }) => label === name)?.amounts;

/** A Widget that was built, or the reason it could not be. */
function built(fromBrief: FromBrief) {
  if (!fromBrief.ok) throw new Error(fromBrief.problem);
  return fromBrief;
}

describe("which Widget the stand-in builds for a brief", () => {
  test.each([
    ["a made-up Plan of another Topic", anotherTopic(), "A deposit, a year on"],
    ["the made-up lemonade stand", lemonadeStand, "The stand's day"],
  ])(
    "%s gets a W1 built from its own Plan, not the cart's",
    async (_, plan, title) => {
      const reply = await replyTo(turnOn(plan, "W1"));

      const checked = checkReply(reply);
      expect(checked.failed).toBeUndefined();
      expect(checked.built).toHaveLength(1);
      expect(titleOf(widgetIn(reply))).toBe(title);
      expect(widgetIn(reply)).not.toEqual(scriptedWidgets.W1);
    },
  );

  test("its own Widget has the brief's sliders, and shows each figure as the Plan writes it", async () => {
    const reply = await replyTo(turnOn(anotherTopic(), "W1"));
    const widget = widgetIn(reply) ?? [];

    expect(startingAmounts(widget)).toEqual({ deposit: 1000, interestRate: 5 });
    expect(tablesOf(widget)).toEqual([
      {
        rows: ["Interest", "Worth in a year"],
        shownAs: { decimals: 0, percent: false },
      },
      {
        rows: ["Payment worth today"],
        shownAs: { decimals: 2, percent: false },
      },
      { rows: ["Interest rate"], shownAs: { decimals: 0, percent: true } },
    ]);
    // Its words point at the first figure it shows.
    expect(checkReply(reply).words).toContain("[Interest](amount:Interest)");
  });

  test.each([
    [
      "Accounting 101 Lesson 1",
      lessonOne,
      ["W1", "W2", "W3", "W4", "W5", "W6", "W7"],
    ],
    ["the made-up Lesson", madeUpLesson, ["W1", "W2"]],
  ])(
    "%s keeps the hand-written Widgets, chosen by each brief's id and title",
    async (_, plan, briefs) => {
      for (const brief of briefs) {
        const reply = await replyTo(
          turnOn(plan, "W1", {
            did: { kind: "said", words: `Show me ${brief}` },
          }),
        );
        expect(widgetIn(reply), brief).toEqual(scriptedWidgets[brief]);
      }
    },
  );

  test("a brief its Plan does not have gets no Widget", async () => {
    const reply = await replyTo(turnOn(madeUpLesson, "W3"));

    expect(widgetIn(reply)).toBeUndefined();
  });

  test("a pick builds the brief its answer names from the pick's own Plan", async () => {
    const reading = readLessonPlan(lemonadeStand);
    if (!reading.ok) throw new Error("The lemonade stand cannot be read");
    const [asked] = reading.plan.testIntuitions;
    const reply = await replyTo(
      turnOn(lemonadeStand, "W1", {
        testIntuition: { asked, picks: [] },
        did: {
          kind: "picked",
          testIntuition: 1,
          answer: "b",
          text: "It stays the same.",
          right: false,
        },
      }),
    );

    expect(titleOf(widgetIn(reply))).toBe("The stand's day");
  });

  test("a Widget left with less than its brief says what the pane had no room for", async () => {
    // Lesson 1, with W4 retitled, so the stand-in builds it from the Plan.
    const plan = lessonOne.replace(
      "### W4 · First day to last day",
      "### W4 · The year, from end to end",
    );

    const reply = await replyTo(turnOn(plan, "W4"));

    expect(titleOf(widgetIn(reply))).toBe("The year, from end to end");
    expect(checkReply(reply).words).toContain(
      "It leaves off Loan repaid and Paid to Maya: the Widget pane has no room for them.",
    );
  });

  test("a brief that cannot be built is said by name, and builds nothing", async () => {
    const plan = anotherTopic(tooDeep);

    const reply = await replyTo(turnOn(plan, "W1"));

    expect(widgetIn(reply)).toBeUndefined();
    expect(reply).toContain(
      "W1 · Fees, then interest cannot be built as written: working out Interest 6 takes 6 finance-rule calls",
    );
  });
});

/** Interest on interest, six times: no sum to put straight into another. */
const tooDeep = depositWith(
  [
    "| Interest 1 | `percentage` | Deposit, Interest rate |",
    ...[2, 3, 4, 5, 6].map(
      (n) =>
        `| Interest ${n} | \`percentage\` | Interest ${n - 1}, Interest rate |`,
    ),
  ].join("\n"),
  "Interest 1 50",
);

describe("building a Widget from a brief", () => {
  test("sums nested deeper than five calls go straight into one subtract inside the rule that needs them", () => {
    const brief = onlyBrief(
      anotherTopic(
        depositWith(
          [
            "| Left after fee 1 | `subtract` | Deposit, Fee |",
            ...[2, 3, 4, 5].map(
              (n) =>
                `| Left after fee ${n} | \`subtract\` | Left after fee ${n - 1}, Fee |`,
            ),
            "| Interest on what is left | `percentage` | Left after fee 5, Interest rate |",
          ].join("\n"),
          "Left after fee 5 995; Interest on what is left 49.75",
        ),
      ),
    );

    const { messages } = built(widgetFromBrief(brief));

    expect(shownAs(messages, "Interest on what is left")).toEqual([
      {
        "@call": "percentage",
        args: {
          amounts: [
            {
              "@call": "subtract",
              args: { amounts: [{ "@path": "/deposit" }, 1, 1, 1, 1, 1] },
            },
            { "@path": "/interestRate" },
          ],
        },
      },
    ]);
    expect(checkReply(withWidget(messages)).failed).toBeUndefined();
  });

  test("a figure is written with as many places after the point as any setting writes it with", () => {
    const brief = onlyBrief(
      anotherTopic(
        `${deposit}\n| At 5.5% | Interest rate 5.5% | Interest 55; Interest rate 5.5% |`,
      ),
    );

    const { messages } = built(widgetFromBrief(brief));

    // It opens at 5%, but written with no places after the point, 5.5% would show as 6%.
    expect(tablesOf(messages)).toContainEqual({
      rows: ["Interest rate"],
      shownAs: { decimals: 1, percent: true },
    });
  });

  test("an amount's name never gives a piece another piece's id, and holds it under plain letters", () => {
    const brief = onlyBrief(
      anotherTopic(`### W1 · Named like its pieces

- **The Student must see** three amounts and their sum.
- **Fixed figures.** None.
- **The Student can change** the root, 0 to 10 in steps of 1 (starts at 5), the figures, 0 to 10 in steps of 1 (starts at 2), and the café's takings, 0 to 10 in steps of 1 (starts at 1).

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Sum | \`add\` | Root, Figures, Café's takings |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| As it opens | as they start | Sum 8 |`),
    );

    const { messages } = built(widgetFromBrief(brief));

    expect(checkReply(withWidget(messages)).failed).toBeUndefined();
    expect(startingAmounts(messages)).toEqual({
      root: 5,
      figures: 2,
      cafesTakings: 1,
    });
  });

  test("an amount both taken away and added back drops out of the sum, so a chain can fit in five calls", () => {
    const brief = onlyBrief(
      anotherTopic(`### W1 · A fee put back, then interest on interest

- **The Student must see** the deposit, the fee taken off and put back, and interest on interest.
- **Fixed figures.** A fee of 1.
- **The Student can change** the deposit, 0 to 2,000 in steps of 100 (starts at 1,000), and the interest rate, 0% to 10% in steps of 1% (starts at 10%).

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Fee | fixed | 1 |
| Less the fee | \`subtract\` | Deposit, Fee |
| Fee put back | \`add\` | Less the fee, Fee |
${[1, 2, 3, 4]
  .map(
    (n) =>
      `| Interest ${n} | \`percentage\` | ${n === 1 ? "Fee put back" : `Interest ${n - 1}`}, Interest rate |`,
  )
  .join("\n")}

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| As it opens | as they start | Interest 4 0.1 |`),
    );

    const { messages } = built(widgetFromBrief(brief));

    const onTheRate = (amount: unknown) => ({
      "@call": "percentage",
      args: { amounts: [amount, { "@path": "/interestRate" }] },
    });
    expect(shownAs(messages, "Interest 4")).toEqual([
      onTheRate(onTheRate(onTheRate(onTheRate({ "@path": "/deposit" })))),
    ]);
  });

  test("a chain no sum can shorten cannot be built, and names the amount", () => {
    expect(widgetFromBrief(onlyBrief(anotherTopic(tooDeep)))).toEqual({
      ok: false,
      problem:
        "working out Interest 6 takes 6 finance-rule calls, one inside another, even with every sum's amounts put straight into one add or subtract, and A2UI allows 5.",
    });
  });

  test("a switch that starts on neither of its options cannot be built, and names the switch", () => {
    const brief = onlyBrief(
      anotherTopic(`### W1 · A bank, or none

- **The Student must see** what the fee leaves of the deposit.
- **Fixed figures.** A fee of 10.
- **The Student can change** the deposit, 0 to 2,000 in steps of 100 (starts at 1,000); and the bank, "Yes" or "No" (starts at "Maybe").

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Fee | fixed | 10 |
| Left | \`subtract\` | Deposit, Fee |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| As it opens | as they start | Left 990 |`),
    );

    expect(widgetFromBrief(brief)).toEqual({
      ok: false,
      problem: 'Bank starts at "Maybe", which is neither "Yes" nor "No".',
    });
  });

  test("with more than the pane holds, the first setting's figures come first, and the rest are named as left off", () => {
    const brief = briefIn(lessonOne, "W4");
    if (!brief) throw new Error("Lesson 1 has no W4");

    const { shows, leftOff, messages } = built(widgetFromBrief(brief));

    expect(shows).toEqual(brief.settings[0].gives.map(({ amount }) => amount));
    expect(leftOff).toEqual(["Loan repaid", "Paid to Maya"]);
    // A slider left off is fixed where it starts.
    expect(startingAmounts(messages)).toEqual({
      sales: 40000,
      grindersPrice: 3000,
    });
    expect(checkReply(withWidget(messages)).failed).toBeUndefined();
  });

  test("with more sliders than the pane holds, the first setting's figures still come before the sliders it moves", () => {
    const items = Array.from({ length: 20 }, (_, at) => at + 1);
    const brief = onlyBrief(
      anotherTopic(`### W1 · Twenty items

- **The Student must see** four items doubled.
- **Fixed figures.** None.
- **The Student can change** ${items.map((n) => `item ${n}, 0 to 100 in steps of 1 (starts at ${n})`).join(", ")}.

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
${[1, 2, 3, 4].map((n) => `| Double ${n} | \`add\` | Item ${n}, Item ${n} |`).join("\n")}

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| Each one more | ${items.map((n) => `Item ${n} ${n + 1}`).join("; ")} | Double 1 4; Double 2 6; Double 3 8; Double 4 10 |`),
    );

    const { shows, leftOff, messages } = built(widgetFromBrief(brief));

    expect(shows).toEqual(["Double 1", "Double 2", "Double 3", "Double 4"]);
    // The table takes three rows, and the seven left hold fourteen sliders.
    expect(leftOff).toEqual(items.slice(14).map((n) => `Item ${n}`));
    expect(Object.keys(startingAmounts(messages))).toHaveLength(14);
    expect(checkReply(withWidget(messages)).failed).toBeUndefined();
  });

  test("a switch opens on its starting option, and each side shows the amounts named for it", () => {
    const brief = briefIn(lessonOne, "W5");
    if (!brief) throw new Error("Lesson 1 has no W5");

    const { messages } = built(widgetFromBrief(brief));

    const pieces = piecesOf(messages);
    const shownOn = (id: string) =>
      ((pieces.get(id)?.stacks ?? []) as { label: string }[]).map(
        ({ label }) => label,
      );
    expect(pieces.get("switch_switch")).toMatchObject({
      component: "TwoWaySwitch",
      value: { "@path": "/switch" },
      sides: [
        { option: "What it cost", child: "switch_switch_1" },
        { option: "Today's estimate", child: "switch_switch_2" },
      ],
    });
    expect(startingAmounts(messages)).toMatchObject({ switch: "What it cost" });
    expect(shownOn("switch_switch_2")).toEqual([
      "Left for Maya at today's estimate",
    ]);
    expect(shownOn("switch_switch_1")).toEqual([
      "Coffee machine at cost",
      "Left for Maya at cost",
      "Estimate above cost",
    ]);
  });

  test("a side shows the amounts that name its option as whole words, and not those that name both", () => {
    const brief = onlyBrief(
      anotherTopic(`### W1 · Two banks

- **The Student must see** what each bank leaves of the deposit.
- **Fixed figures.** A fee at each bank.
- **The Student can change** the deposit, 0 to 2,000 in steps of 100 (starts at 1,000); and the bank, "A" or "B" (starts at "A").

**Worked out by the finance rules.**

| Amount | Finance rule | From |
|---|---|---|
| Fee at A | fixed | 10 |
| Fee at B | fixed | 20 |
| Left at A | \`subtract\` | Deposit, Fee at A |
| Left at B | \`subtract\` | Deposit, Fee at B |
| Gap between A and B | \`subtract\` | Left at A, Left at B |

**Settings the Plan uses.**

| Setting | Amounts set | Figures it gives |
|---|---|---|
| As it opens | as they start | Left at A 990; Left at B 980; Gap between A and B 10 |`),
    );

    const pieces = piecesOf(built(widgetFromBrief(brief)).messages);

    const shownOn = (id: string) =>
      ((pieces.get(id)?.stacks ?? []) as { label: string }[]).map(
        ({ label }) => label,
      );
    expect(shownOn("switch_bank_1")).toEqual(["Fee at A", "Left at A"]);
    expect(shownOn("switch_bank_2")).toEqual(["Fee at B", "Left at B"]);
  });
});

describe("the stand-in's changes to a Widget built from its Plan", () => {
  const widget = () => {
    const { messages } = built(widgetFromBrief(onlyBrief(anotherTopic())));
    return { surfaceId: "W1", messages, amounts: startingAmounts(messages) };
  };

  test("an amount can be set by its slider's label, the brief's own words for it", () => {
    expect(changesAskedFor("Set the interest rate to 8", [widget()])).toBe(
      `\n<a2ui-json>\n${JSON.stringify([
        {
          version: "1.0",
          updateDataModel: { surfaceId: "W1", path: "/interestRate", value: 8 },
        },
      ])}\n</a2ui-json>`,
    );
  });

  test("an amount can still be set by the name it is held under", () => {
    expect(changesAskedFor("Set deposit to 1500", [widget()])).toContain(
      '"path":"/deposit","value":1500',
    );
  });

  test("a name that is neither is tried as written, for the Lesson turn to refuse", () => {
    expect(changesAskedFor("Set payment to 500", [widget()])).toContain(
      '"path":"/payment","value":500',
    );
  });
});

/** A reply carrying only a Widget. */
const withWidget = (messages: WidgetMessages) =>
  `<a2ui-json>\n${JSON.stringify(messages)}\n</a2ui-json>`;
