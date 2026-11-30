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
import type { Citation } from "@/lesson-attempts/exchange";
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
 * built, if any, with each web citation moved to its place in those words.
 * Throws when the reply holds a Widget the Building blocks cannot show.
 */
export function readReply(
  reply: string,
  cited: Citation[] = [],
): { words: string; citations: Citation[]; widget?: WidgetMessages } {
  const parts = widgetProcessor().parseResponse(reply);
  let words = "";
  let read = 0;
  const citations: Citation[] = [];
  for (const part of parts) {
    if (part.type !== "text") continue;
    // Each text part is a piece of the reply as written, trimmed.
    const at = reply.indexOf(part.text, read);
    if (at >= 0) read = at + part.text.length;
    if (words) words += "\n\n";
    const moved = words.length - at;
    for (const { start, end, ...page } of cited) {
      if (at < 0 || start < at || end > at + part.text.length) continue;
      citations.push({ ...page, start: start + moved, end: end + moved });
    }
    words += part.text;
  }
  const widget = parts.flatMap((part) =>
    part.type === "a2ui" ? part.a2ui : [],
  );
  return widget.length > 0
    ? { words, citations, widget }
    : { words, citations };
}
