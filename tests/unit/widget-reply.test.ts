import { expect, test } from "vitest";
import { scriptedWidgets } from "@/ai-services/scripted-widgets";
import type { LessonPlan } from "@/lesson-plans/read-lesson-plan";
import { buildingBlocksId, readWords } from "@/widgets/building-blocks";
import { financeRuleNames } from "@/widgets/finance-rules";
import { checkReply, describeBuildingBlocks } from "@/widgets/widget-reply";

// A lemonade stand's day, built the way the Chatbot is told to: cups sold is
// the amount the Student changes, tips a fixed figure, and sales worked out by
// a finance rule.
const cups = { "@path": "/cups" };
const frame = (...children: string[]) => ({
  id: "root",
  component: "Widget",
  title: "The stand's day",
  children,
});
const sales = (
  total: unknown = { "@call": "add", args: { amounts: [cups, 20] } },
  cupsAmount: unknown = cups,
) => ({
  id: "sales",
  component: "BlockStacks",
  lowest: 0,
  highest: 200,
  stacks: [
    {
      label: "Sales",
      total,
      blocks: [
        { label: "Cups", amount: cupsAmount, tone: "green" },
        { label: "Tips", amount: 20, tone: "grey" },
      ],
    },
  ],
});
const slider = (change: Record<string, unknown> = {}) => ({
  id: "cups",
  component: "AmountSlider",
  label: "Cups sold",
  value: cups,
  min: 0,
  max: 100,
  step: 10,
  ...change,
});

/** A reply as the model is told to write one: words, then a Widget. */
function replyWith({
  components = [frame("sales", "cups"), sales(), slider()] as object[],
  dataModel = { cups: 40 } as Record<string, unknown>,
} = {}) {
  return `Here is the stand's day.
<a2ui-json>
${JSON.stringify([
  {
    version: "1.0",
    createSurface: { surfaceId: "W1", catalogId: buildingBlocksId },
  },
  { version: "1.0", updateComponents: { surfaceId: "W1", components } },
  {
    version: "1.0",
    updateDataModel: { surfaceId: "W1", path: "/", value: dataModel },
  },
])}
</a2ui-json>`;
}

test("a reply comes apart into the words the Student reads and the Widget it built, which passes the check", () => {
  const checked = checkReply(replyWith());

  expect(checked).toEqual({
    citations: [],
    words: "Here is the stand's day.",
    built: [expect.any(Object)],
    amountsSet: [],
  });
  expect(checked.built).toMatchObject([
    { surfaceId: "W1", messages: { length: 3 }, amounts: { cups: 40 } },
  ]);
});

test("a reply with no Widget is words alone", () => {
  expect(checkReply("Profit is what is left of sales.")).toEqual({
    citations: [],
    words: "Profit is what is left of sales.",
    built: [],
    amountsSet: [],
  });
});

test("a worked-out figure stored as an input fails, and the reason names it", () => {
  const checked = checkReply(
    replyWith({
      components: [
        frame("sales", "cups"),
        sales({ "@path": "/sales" }),
        slider(),
      ],
      dataModel: { cups: 40, sales: 60 },
    }),
  );

  expect(checked).toEqual({
    citations: [],
    words: "Here is the stand's day.",
    failed: expect.stringContaining("/sales"),
  });
  expect(checked.failed).toContain("no AmountSlider changes it");
});

test.each(["BlockStacks", "LedgerStacks"])(
  "%s rejects a fixed total beside amounts that move",
  (component) => {
    const checked = checkReply(
      replyWith({
        components: [
          frame("sales", "cups"),
          { ...sales(60), component },
          slider(),
        ],
      }),
    );
    expect(checked.failed).toBe(
      `The stack "Sales" in the ${component} "sales" has its total fixed at 60, though its blocks move: work the total out by calling the add finance rule.`,
    );
  },
);

test("a stack of fixed figures may have a fixed total", () => {
  const checked = checkReply(
    replyWith({
      components: [frame("sales", "cups"), sales(40, 20), slider()],
    }),
  );

  // The stack does not move, so its total cannot go wrong. The slider still
  // has its amount to change, though nothing reads it.
  expect(checked.failed).toBeUndefined();
});

for (const [tiedTo, value, dataModel] of [
  ["a fixed figure", 40, {}],
  ["a worked-out figure", { "@call": "add", args: { amounts: [20, 20] } }, {}],
  ["an amount the Widget does not hold", { "@path": "/cupsSold" }, {}],
] as const) {
  test(`a control tied to ${tiedTo}, not to a changeable amount, fails, and the reason names it`, () => {
    const checked = checkReply(
      replyWith({
        components: [
          frame("sales", "cups"),
          sales({ "@call": "add", args: { amounts: [20, 20] } }, 20),
          slider({ value }),
        ],
        dataModel,
      }),
    );

    expect(checked.failed).toBe(
      'The AmountSlider "cups" (Cups sold) is not tied to a changeable amount: its value must be a path to an amount in the data model, such as {"@path": "/cups"}.',
    );
  });
}

for (const startsAt of [120, -10]) {
  test(`a control that starts outside its range, at ${startsAt}, fails, and the reason names it`, () => {
    const checked = checkReply(replyWith({ dataModel: { cups: startsAt } }));

    expect(checked.failed).toBe(
      `The AmountSlider "cups" (Cups sold) starts at ${startsAt}, outside its range of 0 to 100.`,
    );
  });
}

test("a control may start at either end of its range", () => {
  for (const startsAt of [0, 100]) {
    expect(checkReply(replyWith({ dataModel: { cups: startsAt } }))).toEqual({
      citations: [],
      words: "Here is the stand's day.",
      built: [expect.objectContaining({ amounts: { cups: startsAt } })],
      amountsSet: [],
    });
  }
});

test("a Widget whose block never closes fails, and the words before it are kept", () => {
  const reply = replyWith().replace("\n</a2ui-json>", "");

  expect(checkReply(reply)).toEqual({
    citations: [],
    words: "Here is the stand's day.",
    failed: expect.stringContaining("</a2ui-json>"),
  });
});

test("a message to a Widget that is not on screen fails, and the reason names it", () => {
  const checked = checkReply(`Cups are now 60.
<a2ui-json>
${JSON.stringify([
  {
    version: "1.0",
    updateDataModel: { surfaceId: "W5", path: "/cups", value: 60 },
  },
])}
</a2ui-json>`);

  expect(checked).toEqual({
    citations: [],
    words: "Cups are now 60.",
    failed: expect.stringContaining("W5"),
  });
});

/** The stand's day, as it stands on screen. */
const onScreen = () => checkReply(replyWith()).built ?? [];

test("a new Widget under the name of the Widget on screen fails, and the reason names it", () => {
  expect(checkReply(replyWith(), onScreen()).failed).toBe(
    "Surface W1 already exists.",
  );
});

test("removing the Widget on screen changes nothing, and setting one of its amounts is taken", () => {
  const checked = checkReply(
    `Cups are now 60.
<a2ui-json>
${JSON.stringify([
  {
    version: "1.0",
    updateDataModel: { surfaceId: "W1", path: "/cups", value: 60 },
  },
  { version: "1.0", deleteSurface: { surfaceId: "W1" } },
])}
</a2ui-json>`,
    onScreen(),
  );

  expect(checked).toEqual({
    citations: [],
    words: "Cups are now 60.",
    built: [],
    amountsSet: [{ widget: "W1", amount: "cups", label: "Cups sold", to: 60 }],
  });
});

test("removing a Widget that is not on screen fails, and the reason names it", () => {
  const reply = replyWith().replace(
    "\n</a2ui-json>",
    `\n</a2ui-json>\n<a2ui-json>\n${JSON.stringify([
      { version: "1.0", deleteSurface: { surfaceId: "W9" } },
    ])}\n</a2ui-json>`,
  );

  expect(checkReply(reply).failed).toBe(
    'The reply removes the Widget "W9", which is not on screen to remove. Build one new Widget whole, and nothing else.',
  );
});

test("a reply that builds two Widgets fails: the Widget pane shows one", () => {
  const second = replyWith()
    .replace("Here is the stand's day.", "")
    .replaceAll('"W1"', '"W2"');

  expect(checkReply(`${replyWith()}\n${second}`).failed).toBe(
    "The reply builds 2 Widgets, W1 and W2. The Widget pane shows one: build one.",
  );
});

test("an amount read that is not on screen fails, and the reason names it", () => {
  const price = { "@path": "/price" };
  const checked = checkReply(
    replyWith({
      components: [
        frame("sales", "cups"),
        sales({ "@call": "add", args: { amounts: [cups, price] } }, price),
        slider(),
      ],
    }),
  );

  expect(checked.failed).toBe(
    'The BlockStacks "sales" reads /price, which is not on screen: no amount in the data model has that path.',
  );
});

/** The stand's day with `count` sliders: cups sold, and more amounts. */
function withSliders(count: number) {
  const more = Array.from({ length: count - 1 }, (_, n) => `amount${n + 1}`);
  return replyWith({
    components: [
      frame("sales", "cups", ...more),
      sales(),
      slider(),
      ...more.map((name) =>
        slider({ id: name, label: name, value: { "@path": `/${name}` } }),
      ),
    ],
    dataModel: Object.fromEntries(["cups", ...more].map((name) => [name, 40])),
  });
}

test("a Widget too big for the Widget pane fails, and the reason names its size", () => {
  // The stacks take four rows of the pane and each slider one.
  expect(checkReply(withSliders(7)).failed).toBe(
    "The Widget is too big for the Widget pane: its Building blocks take 11 rows, and the pane holds 10. Show fewer amounts or blocks.",
  );
});

test("a Widget that fills the Widget pane passes", () => {
  expect(checkReply(withSliders(6)).failed).toBeUndefined();
});

for (const standardPiece of [
  { id: "root", component: "Text", text: "Cups sold" },
  {
    id: "root",
    component: "Slider",
    label: "Cups sold",
    value: cups,
    min: 0,
    max: 100,
  },
]) {
  test(`a Widget built from A2UI's standard ${standardPiece.component} fails: it is not a Building block`, () => {
    expect(checkReply(replyWith({ components: [standardPiece] }))).toEqual({
      citations: [],
      words: "Here is the stand's day.",
      failed: expect.stringContaining(
        `Unknown component type '${standardPiece.component}'`,
      ),
    });
  });
}

/** A Lesson Plan whose tables name no finance rule: the base rules alone. */
const namingNoRules = { widgetBriefs: [] };

/**
 * A Lesson Plan whose one table names every finance rule. A turn is told only
 * the rules its Plan's tables name, so only such a Plan is told them all.
 */
const namingEveryRule = {
  widgetBriefs: [
    {
      amounts: financeRuleNames.map((rule) => ({
        kind: "rule",
        name: rule,
        rule,
        from: [],
      })),
    },
  ],
} as unknown as Pick<LessonPlan, "widgetBriefs">;

/**
 * How the description names a finance rule a figure can call. Some rule names
 * are words the blocks use too ("slope", "mean", "share"), so a rule's name in
 * quotes alone would be there whether the rule is told or not.
 */
const told = (rule: string) => `"@call":{"const":"${rule}"}`;

test("the description of the Building blocks names every block and finance rule", () => {
  const description = describeBuildingBlocks(namingEveryRule);

  for (const block of [
    "Widget",
    "BlockStacks",
    "LedgerStacks",
    "ItemisedBridge",
    "MarkedSwitch",
    "AmountSlider",
  ]) {
    expect(description).toContain(`"${block}"`);
  }
  for (const rule of [
    "add",
    "subtract",
    "smaller",
    "percentage",
    "tax",
    "presentValue",
    "presentValueOfPayments",
    "multiply",
    "divide",
    "larger",
    "share",
    "mean",
    "weightedAverage",
    "squareRoot",
    "afterTax",
    "futureValue",
    "growthRate",
    "presentValueOfGrowingPayments",
    "presentValueForever",
    "yearlyPayment",
    "internalRateOfReturn",
    "payback",
    "impliedReturn",
    "expectedReturn",
    "betaWithDebt",
    "betaWithoutDebt",
    "band",
    "spreadForDebt",
    "rateAtInflation",
    "chanceOfDefault",
    "cumulativeNormal",
    "callOptionValue",
    "putOptionValue",
    "median",
    "standardDeviation",
    "correlation",
    "slope",
    "percentile",
    "pick",
    "naturalLog",
  ]) {
    expect(description).toContain(told(rule));
  }
});

/** A reply carrying a Widget the stand-in builds, after some words. */
const replyBuilding = (words: string, widget: unknown[]) =>
  `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

for (const brief of ["W1", "W3"]) {
  test(`${brief}, built from the payment-order split or the step-down to profit, passes the Widget check`, () => {
    const { words, built } = checkReply(
      replyBuilding("Here it is.", scriptedWidgets[brief]),
    );

    expect(words).toBe("Here it is.");
    expect(built?.[0]?.messages).toEqual(scriptedWidgets[brief]);
  });
}

type Component = Record<string, unknown> & { id: string };

/** W1 or W3, with one of its components changed. */
function changed(
  brief: string,
  id: string,
  change: (component: Component) => void,
) {
  const widget = structuredClone(scriptedWidgets[brief]);
  for (const message of widget) {
    if (!("updateComponents" in message)) continue;
    const component = message.updateComponents.components.find(
      (each) => each.id === id,
    );
    if (component) change(component as Component);
  }
  return widget;
}

test("a payment-order split with only one to pay fails the Widget check", () => {
  const onlyTheBank = changed("W1", "split", (split) => {
    split.claims = (split.claims as unknown[]).slice(0, 1);
  });

  expect(checkReply(replyBuilding("", onlyTheBank)).failed).toContain(
    "claims: Array must contain at least 2 element(s)",
  );
});

test("a step-down line that is neither a start, a cost nor a profit fails the Widget check", () => {
  const withABonus = changed("W3", "year", (year) => {
    (year.lines as Component[])[1].kind = "bonus";
  });

  expect(checkReply(replyBuilding("", withABonus)).failed).toContain(
    "lines.1.kind: Invalid enum value",
  );
});

test("the Chatbot's words about an amount pass through with the Widget, pointing at it", () => {
  const pointing =
    "[Gross profit](amount:Gross profit) is what is left of [sales](amount:Sales).";

  const { words, built } = checkReply(
    replyBuilding(pointing, scriptedWidgets.W3),
  );

  expect(words).toBe(pointing);
  expect(built?.[0]).toBeDefined();
});

test("the Chatbot's words come apart into plain words and words about an amount", () => {
  expect(
    readWords(
      "So [what is left for Maya](amount:Left for Maya ) does not move, [see](https://example.test).",
    ),
  ).toEqual([
    "So ",
    { words: "what is left for Maya", about: "Left for Maya" },
    " does not move, [see](https://example.test).",
  ]);
  expect(readWords("No amount here.")).toEqual(["No amount here."]);
});

test("the description of the Building blocks names the new blocks and says how words point at an amount", () => {
  const description = describeBuildingBlocks(namingNoRules);

  expect(description).toContain('"PaymentSplit"');
  expect(description).toContain('"StepDown"');
  expect(description).toContain(
    "[what is left for Maya](amount:Left for Maya)",
  );
});

test("each web citation keeps its place in the words, on either side of a Widget", () => {
  const before = "Stands sold more ([a.test](https://a.test)).";
  const after = "Carts paid down loans ([b.test](https://b.test)).";
  // The Widget title repeats the later words. Only their occurrence outside
  // its A2UI block is a displayed passage to which a citation can belong.
  const widget = replyWith({
    components: [
      { ...frame("sales", "cups"), title: after },
      sales(),
      slider(),
    ],
  }).replace("Here is the stand's day.", before);
  const reply = `${widget}\n\n  ${after}`;
  const cite = (text: string, link: string, address: string) => ({
    start: reply.lastIndexOf(text) + text.indexOf(link),
    end: reply.lastIndexOf(text) + text.indexOf(link) + link.length,
    title: address,
    address,
  });

  const { words, citations } = checkReply(
    reply,
    [],
    [
      cite(before, "([a.test](https://a.test))", "https://a.test"),
      cite(after, "([b.test](https://b.test))", "https://b.test"),
    ],
  );

  expect(words).toBe(`${before}\n\n${after}`);
  expect(citations.map(({ start, end }) => words.slice(start, end))).toEqual([
    "([a.test](https://a.test))",
    "([b.test](https://b.test))",
  ]);
});

for (const brief of ["W4", "W5", "W6", "W7"]) {
  test(`${brief}, built from the bridge, the two-way switch or the side by side, passes the Widget check`, () => {
    const { words, built } = checkReply(
      replyBuilding("Here it is.", scriptedWidgets[brief]),
    );

    expect(words).toBe("Here it is.");
    expect(built?.[0]?.messages).toEqual(scriptedWidgets[brief]);
  });
}

test("W4's bridge, links and sliders exceed the pane if all are stacked", () => {
  const stacked = changed("W4", "root", (frame) => {
    delete frame.pairedWithNext;
  });
  expect(checkReply(replyBuilding("", stacked)).failed).toContain("15 rows");
});

test("a two-way switch must open on one of its declared options", () => {
  const other = changed("W5", "recordedAt", (control) => {
    (control.sides as Component[])[0].option = "Other";
  });
  expect(checkReply(replyBuilding("", other)).failed).toContain(
    "one of its two distinct options",
  );
});

test("a bridge with no steps from the opening amount to the closing one fails the Widget check", () => {
  const noSteps = changed("W4", "year", (bridge) => {
    bridge.steps = [];
  });

  expect(checkReply(replyBuilding("", noSteps)).failed).toContain(
    "steps: Array must contain at least 1 element(s)",
  );
});

test("a side by side with only one case fails the Widget check", () => {
  const oneCart = changed("W6", "carts", (carts) => {
    carts.cases = (carts.cases as unknown[]).slice(0, 1);
  });

  expect(checkReply(replyBuilding("", oneCart)).failed).toContain(
    "cases: Array must contain at least 2 element(s)",
  );
});

test("a two-way switch with a third option fails the Widget check", () => {
  const threeWays = changed("W5", "recordedAt", (recordedAt) => {
    const sides = recordedAt.sides as Component[];
    recordedAt.sides = [...sides, { ...sides[0], option: "What it was worth" }];
  });

  expect(checkReply(replyBuilding("", threeWays)).failed).toContain(
    "sides: Array must contain at most 2 element(s)",
  );
});

test("a link that lands on nothing fails the Widget check", () => {
  const landsNowhere = changed("W4", "links", (links) => {
    (links.links as Component[])[0].landsOn = [];
  });

  expect(checkReply(replyBuilding("", landsNowhere)).failed).toContain(
    "landsOn: Array must contain at least 1 element(s)",
  );
});

test("a figure worked out more than five calls deep fails the Widget check", () => {
  // Net income is four calls deep; a total of the year's cash, nesting cash
  // at the end inside it, would be six.
  const tooDeep = changed("W4", "yearEnd", (yearEnd) => {
    const [owns] = yearEnd.stacks as Component[];
    const [, , , cash] = owns.blocks as Component[];
    owns.total = {
      "@call": "add",
      args: {
        amounts: [
          3000,
          { "@call": "add", args: { amounts: [cash.amount, 0] } },
        ],
      },
    };
  });

  expect(checkReply(replyBuilding("", tooDeep)).failed).toContain(
    "functionCall depth > 5",
  );
});

test("the description of the Building blocks names the new blocks, and says how deep a figure's calls can go and where a switch starts", () => {
  const description = describeBuildingBlocks(namingNoRules);

  for (const name of ["Bridge", "SideBySide", "TwoWaySwitch", "Links"]) {
    expect(description).toContain(`"${name}"`);
  }
  expect(description).toContain("at most five calls deep");
  expect(description).toContain("each two-way switch at its starting option");
});

test("a replacement piece is checked with the other pieces and keeps the Student's amounts", () => {
  const [saved] = onScreen();
  const patch = (component: object) => `Here is another view.
<a2ui-json>${JSON.stringify([{ version: "1.0", updateComponents: { surfaceId: "W1", components: [component] } }])}</a2ui-json>`;
  const changed = checkReply(patch(slider({ label: "Cups today" })), [
    { ...saved, amounts: { cups: 80 } },
  ]);
  expect(changed.built?.[0]).toMatchObject({
    surfaceId: "W1",
    amounts: { cups: 80 },
  });
  expect(checkReply(patch(sales(99)), [saved]).failed).toContain("fixed");
});

test("an edit cannot reset the Student's other amounts by resending the model", () => {
  const [saved] = onScreen();
  const reply = `<a2ui-json>${JSON.stringify([
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "W1",
        components: [slider({ label: "Cups today" })],
      },
    },
    {
      version: "1.0",
      updateDataModel: { surfaceId: "W1", path: "/", value: { cups: 40 } },
    },
  ])}</a2ui-json>`;
  const result = checkReply(reply, [{ ...saved, amounts: { cups: 80 } }]);
  expect(result.built?.[0]?.amounts).toEqual({ cups: 80 });
});

test("replacing a slider and the display bound to it removes the old input", () => {
  const sold = { "@path": "/sold" };
  const reply = `<a2ui-json>${JSON.stringify([
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "W1",
        components: [
          sales({ "@call": "add", args: { amounts: [sold, 20] } }, sold),
          slider({ value: sold, label: "Sold today" }),
        ],
      },
    },
    {
      version: "1.0",
      updateDataModel: { surfaceId: "W1", path: "/sold", value: 70 },
    },
  ])}</a2ui-json>`;
  expect(checkReply(reply, onScreen()).built?.[0]?.amounts).toEqual({
    sold: 70,
  });
});

test("a reply may update an existing piece alongside a new Widget", () => {
  const [prior] = onScreen();
  const change = {
    version: "1.0",
    updateComponents: {
      surfaceId: "W1",
      components: [slider({ label: "Cups today" })],
    },
  };
  const checked = checkReply(
    `${replyWith().replaceAll('"W1"', '"W2"')}\n<a2ui-json>${JSON.stringify([change])}</a2ui-json>`,
    [prior],
  );
  expect(checked.built?.map((widget) => widget.surfaceId)).toEqual([
    "W2",
    "W1",
  ]);
});
