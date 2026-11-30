// The server's side of Widgets: what the Chatbot is told about the Building
// blocks, and reading its reply into words and the Widget it built. A reply is
// read whole, so nothing of a Widget leaves the server until all of it is in.

import {
  A2uiGenerator,
  type A2uiRequestProcessor,
  Catalog,
  CatalogConfig,
  DirectJsonFormatFactory,
} from "@a2ui/agent";
import {
  buildingBlockApis,
  buildingBlockInstructions,
  buildingBlocksId,
  financeRuleApis,
  type WidgetMessages,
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
 * Reads the Chatbot's reply as the words the Student reads and the Widget it
 * built, if any. Throws when the reply holds a Widget the Building blocks
 * cannot show.
 */
export function readReply(reply: string): {
  words: string;
  widget?: WidgetMessages;
} {
  const parts = widgetProcessor().parseResponse(reply);
  const words = parts
    .flatMap((part) => (part.type === "text" ? [part.text.trim()] : []))
    .filter(Boolean)
    .join("\n\n");
  const widget = parts.flatMap((part) =>
    part.type === "a2ui" ? part.a2ui : [],
  );
  return widget.length > 0 ? { words, widget } : { words };
}
