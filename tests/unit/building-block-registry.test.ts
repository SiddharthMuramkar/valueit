import { describe, expect, test } from "vitest";
import { theCartsBalanceSheet } from "@/ai-services/scripted-widgets";
import { registeredBlocks } from "@/widgets/blocks";
import type { BlockSample } from "@/widgets/blocks/shared-schema";
import { buildingBlockViews } from "@/widgets/building-block-views";
import {
  buildingBlockApis,
  buildingBlockSetNames,
  buildingBlocksId,
  childRows,
  readRegisteredPiece,
  rowsTakenBy,
  sampleWidget,
  WidgetFrameApi,
  widgetPaneRows,
} from "@/widgets/building-blocks";
import {
  checkRegisteredPiece,
  checkReply,
  describeBuildingBlocks,
  opened,
} from "@/widgets/widget-reply";

// Every block in a folder of its own, read through the registry: a block is
// added as its folder and its imports and entry in `src/widgets/blocks/index.ts`,
// and these hold for it without another line anywhere.

/** The rows of the Widget pane a sample's frame fills, pairs side by side. */
function rowsOf({ components }: BlockSample) {
  const pieces = new Map(components.map((piece) => [piece.id, piece]));
  const frame = components.find(({ component }) => component === "Widget");
  const rowsFor = (id: string) => {
    const { id: _id, component, ...properties } = pieces.get(id) ?? {};
    return rowsTakenBy(String(component), properties);
  };
  return childRows(
    frame?.children as string[],
    frame?.pairedWithNext as number[] | undefined,
  ).reduce((sum, row) => sum + Math.max(...row.map(rowsFor)), 0);
}

/**
 * Text as the model reads it in the set's instructions, which reach it as a
 * string inside the catalog's JSON.
 */
const inInstructions = (text: string) => JSON.stringify(text).slice(1, -1);

test("there is a registered block to check", () => {
  expect(registeredBlocks.length).toBeGreaterThan(0);
});

test("the registry lists its blocks in alphabetical order of their names, so blocks added side by side take lines apart", () => {
  const names = registeredBlocks.map(({ api }) => api.name);

  expect(names).toEqual(names.toSorted());
});

test("the set has a name of its own for the registered blocks", () => {
  expect(buildingBlocksId).toBe(
    "https://value-it.xyz/building-blocks/statistics-and-fundamentals",
  );
  expect(new Set(buildingBlockSetNames).size).toBe(
    buildingBlockSetNames.length,
  );
});

test.each(buildingBlockSetNames)(
  "a Widget saved under %s opens with today's set",
  (name) => {
    const [create, ...rest] = theCartsBalanceSheet();
    if (!("createSurface" in create)) throw new Error("No createSurface");
    const saved = [
      {
        ...create,
        createSurface: { ...create.createSurface, catalogId: name },
      },
      ...rest,
    ];

    const widget = opened({
      surfaceId: "W2",
      messages: saved,
      amounts: { loan: 5000 },
    });

    expect(widget?.amounts).toEqual({ loan: 5000 });
    expect(widget?.messages[0]).toMatchObject({
      createSurface: { catalogId: buildingBlocksId },
    });
  },
);

describe.each(registeredBlocks.map((block) => [block.api.name, block]))(
  "%s",
  (name, { api, view, sample }) => {
    test("has a sample that uses it and passes the Widget check", () => {
      const widget = sampleWidget(sample);
      const { failed, built } = checkReply(
        `Here it is.\n<a2ui-json>\n${JSON.stringify(widget)}\n</a2ui-json>`,
      );

      expect(failed).toBeUndefined();
      expect(built?.[0]?.messages).toEqual(widget);
      expect(sample.components.map(({ component }) => component)).toContain(
        name,
      );
    });

    test("has a sample that fits the ten rows of the Widget pane", () => {
      expect(rowsOf(sample)).toBeLessThanOrEqual(widgetPaneRows);
      expect(widgetPaneRows).toBe(10);
    });

    /** The sample's first piece of this block, as its properties. */
    function sampled() {
      const piece = sample.components.find(
        ({ component }) => component === name,
      );
      const { id: _id, component: _component, ...properties } = piece ?? {};
      return properties;
    }

    test.each([
      ["@accessibility", { "@accessibility": { label: "Made-up label" } }],
      ["accessibility", { accessibility: { label: "Made-up label" } }],
      ["@metadata", { "@metadata": { extensions: {} } }],
      ["@catalogId", { "@catalogId": buildingBlocksId }],
    ])(
      "reads a piece with the %s A2UI allows on every piece as one without it, so its check and its rows still hold",
      (_, everyPiece) => {
        const read = readRegisteredPiece(name, sampled());
        expect(read?.refused).toBeUndefined();

        expect(
          readRegisteredPiece(name, { ...sampled(), ...everyPiece }),
        ).toEqual(read);
        expect(rowsTakenBy(name, { ...sampled(), ...everyPiece })).toBe(
          rowsTakenBy(name, sampled()),
        );
      },
    );

    test("finds a piece its schema refuses wrong in itself, never passing it unchecked, and it fits no pane", () => {
      const refused = { ...sampled(), madeUpProperty: 1 };

      expect(checkRegisteredPiece("odd", name, refused)).toEqual([
        expect.stringMatching(
          new RegExp(`^The ${name} "odd" does not read as a ${name}: .+`),
        ),
      ]);
      expect(rowsTakenBy(name, refused)).toBe(Number.POSITIVE_INFINITY);
    });

    test("is one the server reads replies against, a Widget may hold and the browser draws", () => {
      expect(buildingBlockApis).toContain(api);
      expect(WidgetFrameApi.allowedChildren).toContain(name);
      expect(view.name).toBe(name);
      expect(buildingBlockViews.components.get(name)).toBeDefined();
    });

    test("is told to the model, with how to use it and how many rows it takes", () => {
      const description = describeBuildingBlocks({ widgetBriefs: [] });

      expect(description).toContain(`"${name}"`);
      expect(description).toContain(inInstructions(`${name}: ${api.usage}`));
      expect(description).toContain(inInstructions(api.rowsNote));
    });

    test("tells the model how the Chatbot's words point at its amounts, with an example", () => {
      expect(api.usage).toMatch(/\[[^\]]+\]\(amount:[^)]+\)/);
    });

    test("has a name no other block has", () => {
      expect(
        buildingBlockApis.filter((other) => other.name === name),
      ).toHaveLength(1);
    });
  },
);
