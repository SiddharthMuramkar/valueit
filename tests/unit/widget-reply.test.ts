import { expect, test } from "vitest";
import { buildingBlocksId } from "@/widgets/building-blocks";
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
  const { words, built } = readReply(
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
  expect(built).toMatchObject([
    { surfaceId: "W1", messages: { length: 3 }, amounts: { cups: 40 } },
  ]);
});

test("a reply with no Widget is words alone", () => {
  expect(readReply("Profit is what is left of sales.")).toEqual({
    words: "Profit is what is left of sales.",
    citations: [],
    built: [],
    amountsSet: [],
  });
});

test("each web citation keeps its place in the words, on either side of a Widget", () => {
  const before = "Stands sold more ([a.test](https://a.test)).";
  const after = "Carts paid down loans ([b.test](https://b.test)).";
  const widget = replyWith([
    { id: "root", component: "Widget", title: "Day", children: ["cups"] },
    {
      id: "cups",
      component: "AmountSlider",
      label: "Cups sold",
      value: { "@path": "/cups" },
      min: 0,
      max: 100,
      step: 10,
    },
  ]).replace("Here is the stand's day.", before);
  const reply = `${widget}\n\n  ${after}`;
  const cite = (text: string, link: string, address: string) => ({
    start: reply.indexOf(text) + text.indexOf(link),
    end: reply.indexOf(text) + text.indexOf(link) + link.length,
    title: address,
    address,
  });

  const { words, citations } = readReply(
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
