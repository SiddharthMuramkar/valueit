import { expect, test } from "vitest";
import { scriptedWidgets } from "@/ai-services/scripted-widgets";
import { buildingBlocksId, readWords } from "@/widgets/building-blocks";
import { describeBuildingBlocks, readReply } from "@/widgets/widget-reply";

/** A reply as the model is told to write one: words, then a Widget. */
const replyWith = (components: Record<string, unknown>[]) =>
  `Here is the stand's day.
<a2ui-json>
${JSON.stringify([
  {
    version: "1.0",
    createSurface: { surfaceId: "W1", catalogId: buildingBlocksId },
  },
  { version: "1.0", updateComponents: { surfaceId: "W1", components } },
  {
    version: "1.0",
    updateDataModel: { surfaceId: "W1", path: "/", value: { cups: 40 } },
  },
])}
</a2ui-json>`;

test("a reply comes apart into the words the Student reads and the Widget it built", () => {
  const { words, widget } = readReply(
    replyWith([
      {
        id: "root",
        component: "Widget",
        title: "The stand's day",
        children: ["cups"],
      },
      {
        id: "cups",
        component: "AmountSlider",
        label: "Cups sold",
        value: { "@path": "/cups" },
        min: 0,
        max: 100,
        step: 10,
      },
    ]),
  );

  expect(words).toBe("Here is the stand's day.");
  expect(widget).toHaveLength(3);
});

test("a reply with no Widget is words alone", () => {
  expect(readReply("Profit is what is left of sales.")).toEqual({
    words: "Profit is what is left of sales.",
  });
});

for (const standardPiece of [
  { id: "root", component: "Text", text: "Cups sold" },
  {
    id: "root",
    component: "Slider",
    label: "Cups sold",
    value: { "@path": "/cups" },
    min: 0,
    max: 100,
  },
]) {
  test(`a Widget built from A2UI's standard ${standardPiece.component} is refused`, () => {
    expect(() => readReply(replyWith([standardPiece]))).toThrow(
      `Unknown component type '${standardPiece.component}'`,
    );
  });
}

test("the description of the Building blocks names every block and finance rule", () => {
  const description = describeBuildingBlocks();

  for (const name of [
    "Widget",
    "BlockStacks",
    "AmountSlider",
    "add",
    "subtract",
    "smaller",
    "percentage",
    "tax",
    "presentValue",
    "presentValueOfPayments",
  ]) {
    expect(description).toContain(`"${name}"`);
  }
});

/** A reply carrying a Widget the stand-in builds, after some words. */
const replyBuilding = (words: string, widget: unknown[]) =>
  `${words}\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`;

for (const brief of ["W1", "W3"]) {
  test(`${brief}, built from the payment-order split or the step-down to profit, passes the Widget check`, () => {
    const { words, widget } = readReply(
      replyBuilding("Here it is.", scriptedWidgets[brief]),
    );

    expect(words).toBe("Here it is.");
    expect(widget).toEqual(scriptedWidgets[brief]);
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

  expect(() => readReply(replyBuilding("", onlyTheBank))).toThrow(
    "claims: Array must contain at least 2 element(s)",
  );
});

test("a step-down line that is neither a start, a cost nor a profit fails the Widget check", () => {
  const withABonus = changed("W3", "year", (year) => {
    (year.lines as Component[])[1].kind = "bonus";
  });

  expect(() => readReply(replyBuilding("", withABonus))).toThrow(
    "lines.1.kind: Invalid enum value",
  );
});

test("the Chatbot's words about an amount pass through with the Widget, pointing at it", () => {
  const pointing =
    "[Gross profit](amount:Gross profit) is what is left of [sales](amount:Sales).";

  const { words, widget } = readReply(
    replyBuilding(pointing, scriptedWidgets.W3),
  );

  expect(words).toBe(pointing);
  expect(widget).toBeDefined();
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
  const description = describeBuildingBlocks();

  expect(description).toContain('"PaymentSplit"');
  expect(description).toContain('"StepDown"');
  expect(description).toContain(
    "[what is left for Maya](amount:Left for Maya)",
  );
});

for (const brief of ["W4", "W5", "W6", "W7"]) {
  test(`${brief}, built from the bridge, the two-way switch or the side by side, passes the Widget check`, () => {
    const { words, widget } = readReply(
      replyBuilding("Here it is.", scriptedWidgets[brief]),
    );

    expect(words).toBe("Here it is.");
    expect(widget).toEqual(scriptedWidgets[brief]);
  });
}

test("a bridge with no steps from the opening amount to the closing one fails the Widget check", () => {
  const noSteps = changed("W4", "year", (bridge) => {
    bridge.steps = [];
  });

  expect(() => readReply(replyBuilding("", noSteps))).toThrow(
    "steps: Array must contain at least 1 element(s)",
  );
});

test("a side by side with only one case fails the Widget check", () => {
  const oneCart = changed("W6", "carts", (carts) => {
    carts.cases = (carts.cases as unknown[]).slice(0, 1);
  });

  expect(() => readReply(replyBuilding("", oneCart))).toThrow(
    "cases: Array must contain at least 2 element(s)",
  );
});

test("a two-way switch with a third option fails the Widget check", () => {
  const threeWays = changed("W5", "recordedAt", (recordedAt) => {
    const sides = recordedAt.sides as Component[];
    recordedAt.sides = [...sides, { ...sides[0], option: "What it was worth" }];
  });

  expect(() => readReply(replyBuilding("", threeWays))).toThrow(
    "sides: Array must contain at most 2 element(s)",
  );
});

test("a link that lands on nothing fails the Widget check", () => {
  const landsNowhere = changed("W4", "links", (links) => {
    (links.links as Component[])[0].landsOn = [];
  });

  expect(() => readReply(replyBuilding("", landsNowhere))).toThrow(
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

  expect(() => readReply(replyBuilding("", tooDeep))).toThrow(
    "functionCall depth > 5",
  );
});

test("the description of the Building blocks names the new blocks, and says how deep a figure's calls can go and where a switch starts", () => {
  const description = describeBuildingBlocks();

  for (const name of ["Bridge", "SideBySide", "TwoWaySwitch", "Links"]) {
    expect(description).toContain(`"${name}"`);
  }
  expect(description).toContain("at most five calls deep");
  expect(description).toContain("each two-way switch at its starting option");
});
