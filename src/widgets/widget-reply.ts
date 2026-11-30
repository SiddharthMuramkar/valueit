// The server's side of Widgets: what the Chatbot is told about the Building
// blocks, and the check on a reply before anything of it is shown. A reply is
// read whole, so nothing of a Widget leaves the server until all of it is in
// and has passed.

import {
  A2uiError,
  A2uiGenerator,
  type A2uiRequestProcessor,
  Catalog,
  CatalogConfig,
  DirectJsonFormatFactory,
  type SurfaceModel,
} from "@a2ui/agent";
import type { z } from "zod";
import {
  type BlockStacksApi,
  buildingBlockApis,
  buildingBlockInstructions,
  buildingBlocksId,
  financeRuleApis,
  rowsTakenBy,
  type WidgetMessages,
  widgetPaneRows,
} from "./building-blocks";

let processor: A2uiRequestProcessor | undefined;

function widgetProcessor() {
  processor ??= new A2uiGenerator(
    [
      new CatalogConfig(
        new Catalog(
          buildingBlocksId,
          "1.0",
          buildingBlockApis,
          financeRuleApis,
          { instructions: buildingBlockInstructions },
        ),
      ),
    ],
    undefined,
    new DirectJsonFormatFactory(),
  ).createProcessor({ supportedCatalogIds: [buildingBlocksId] });
  return processor;
}

/**
 * The description of the Building blocks that goes to the Chatbot with each
 * turn: every block and finance rule, and how a reply carries a Widget.
 */
export function describeBuildingBlocks() {
  return widgetProcessor().promptSnippet;
}

/**
 * A reply as checked: the words the Student reads, and the Widget it built if
 * that passed. A Widget that failed is not handed on, only why it failed.
 */
export type CheckedReply =
  | { words: string; widget?: WidgetMessages; failed?: never }
  | { words: string; failed: string; widget?: never };

/**
 * Checks the Chatbot's reply before anything of it is shown: its Widget
 * against the Building blocks, against what is already on screen, and against
 * ValueIt's rules. OpenAI's own report that a reply was cut short is read at
 * the AI services boundary: such a reply never reaches the check.
 */
export function checkReply(reply: string): CheckedReply {
  const { parser } = widgetProcessor();
  const parts = parser.unwrap(reply);
  const words = parts
    .flatMap((part) => (part.type === "text" ? [part.text.trim()] : []))
    .filter(Boolean)
    .join("\n\n");
  if (!parts.some((part) => part.type === "a2ui")) return { words };

  const state = widgetProcessor().createState();
  let widget: WidgetMessages;
  try {
    widget = widgetProcessor()
      .parseResponse(reply, { state })
      .flatMap((part) => (part.type === "a2ui" ? part.a2ui : []));
  } catch (error) {
    if (error instanceof A2uiError) return { words, failed: error.message };
    throw error;
  }

  const failures = [
    ...againstTheScreen(widget, state.surfaceIds),
    ...state.surfaceIds.flatMap((id) => {
      const surface = state.getSurface(id);
      return surface ? brokenRules(surface) : [];
    }),
  ];
  return failures.length > 0
    ? { words, failed: failures.join("\n") }
    : { words, widget };
}

/**
 * What a reply's Widget does against what is already on screen. The Chatbot
 * cannot change a Widget on screen, so a reply builds one new Widget whole.
 * A message to a Widget the reply did not build is refused by A2UI itself,
 * except one removing it.
 */
function againstTheScreen(widget: WidgetMessages, built: string[]) {
  const broken = widget.flatMap((message) =>
    "deleteSurface" in message
      ? [
          `The reply removes the Widget "${message.deleteSurface.surfaceId}", which is not on screen to remove. Build one new Widget whole, and nothing else.`,
        ]
      : [],
  );
  if (built.length > 1) {
    broken.push(
      `The reply builds ${built.length} Widgets, ${listed(built.toSorted())}. The Widget pane shows one: build one.`,
    );
  }
  return broken;
}

const listed = (names: string[]) =>
  new Intl.ListFormat("en-GB", { type: "conjunction" }).format(names);

/** What a Widget does against ValueIt's rules, one line for each rule it breaks. */
function brokenRules(surface: SurfaceModel): string[] {
  const { dataModel } = surface;
  const components = [...surface.componentsModel.values];
  const sliders = components.filter(({ type }) => type === "AmountSlider");
  const changed = new Set<string>();
  const broken: string[] = [];

  // Every control is tied to a changeable amount inside its stated range.
  for (const { id, properties } of sliders) {
    const { value, label, min, max } = properties;
    const control = `The AmountSlider "${id}" (${label})`;
    const path = isPath(value) ? pointer(value["@path"]) : undefined;
    const startsAt = path === undefined ? undefined : dataModel.get(path);
    if (path === undefined || typeof startsAt !== "number") {
      broken.push(
        `${control} is not tied to a changeable amount: its value must be a path to an amount in the data model, such as {"@path": "/${id}"}.`,
      );
      continue;
    }
    changed.add(path);
    if (!(startsAt >= min && startsAt <= max)) {
      broken.push(
        `${control} starts at ${startsAt}, outside its range of ${min} to ${max}.`,
      );
    }
  }

  // The data model holds only the amounts the Student can change.
  for (const path of amountsIn(dataModel.get("/"))) {
    if (!changed.has(path)) {
      broken.push(
        `${path} is in the data model, but no AmountSlider changes it: a worked-out figure is stored as an input. Work it out by calling a finance rule instead.`,
      );
    }
  }

  // No worked-out figure is fixed in place: a total beside blocks that move
  // would be wrong as soon as the Student moved one.
  for (const { id, type, properties } of components) {
    if (type !== "BlockStacks") continue;
    for (const { label, total, blocks } of (properties as BlockStacks).stacks) {
      const moves = blocks.some(({ amount }) => typeof amount !== "number");
      if (typeof total === "number" && moves) {
        broken.push(
          `The stack "${label}" in the BlockStacks "${id}" has its total fixed at ${total}, though its blocks move: work the total out by calling the add finance rule.`,
        );
      }
    }
  }

  // The Widget is not too big for its pane.
  const rows = components.reduce((sum, { type }) => sum + rowsTakenBy(type), 0);
  if (rows > widgetPaneRows) {
    broken.push(
      `The Widget is too big for the Widget pane: its Building blocks take ${rows} rows, and the pane holds ${widgetPaneRows}. Show fewer amounts or blocks.`,
    );
  }

  // Every amount a block reads is on screen. A slider's own amount is checked
  // above.
  for (const { id, type, properties } of components) {
    if (type === "AmountSlider") continue;
    for (const path of new Set(pathsReadBy(properties))) {
      if (typeof dataModel.get(path) !== "number") {
        broken.push(
          `The ${type} "${id}" reads ${path}, which is not on screen: no amount in the data model has that path.`,
        );
      }
    }
  }
  return broken;
}

/** Every path a block reads, in its own properties and in the finance rules it calls. */
function pathsReadBy(value: unknown): string[] {
  if (isPath(value)) return [pointer(value["@path"])];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(pathsReadBy);
}

type BlockStacks = z.infer<typeof BlockStacksApi.schema>;

type Path = { "@path": string };

function isPath(value: unknown): value is Path {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Path)["@path"] === "string"
  );
}

/** A path in the data model, written from its root: /loan. */
function pointer(path: string) {
  return `/${path.replace(/^\/+/, "")}`;
}

/** The path to each value the data model holds, at every depth. */
function amountsIn(value: unknown, at = ""): string[] {
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, inner]) =>
      amountsIn(inner, `${at}/${key}`),
    );
  }
  return [at];
}
