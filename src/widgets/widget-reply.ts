// The server's side of Widgets: what the Chatbot is told about the Building
// blocks, reading its reply into words, the Widget it built and the amounts it
// set, and checking a saved Widget again as it opens. A reply is read whole, so
// nothing of a Widget leaves the server until all of it is in.

import {
  A2uiGenerator,
  type A2uiRequestProcessor,
  Catalog,
  CatalogConfig,
  DirectJsonFormatFactory,
  validatePayload,
} from "@a2ui/agent";
import type { AgentToRendererMessage } from "@a2ui/web_core/v1_0";
import {
  type AmountSet,
  controlsOf,
  holds,
  keptTo,
  type SavedWidget,
  startingAmounts,
} from "./amounts";
import {
  buildingBlockApis,
  buildingBlockInstructions,
  buildingBlockSetNames,
  buildingBlocksId,
  financeRuleApis,
  type WidgetMessages,
} from "./building-blocks";

const buildingBlocks = new Catalog(
  buildingBlocksId,
  "1.0",
  buildingBlockApis,
  financeRuleApis,
  { instructions: buildingBlockInstructions },
);

let processor: A2uiRequestProcessor | undefined;

function widgetProcessor() {
  processor ??= new A2uiGenerator(
    [new CatalogConfig(buildingBlocks)],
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

/** What a reply comes to once it is read. */
export type ReadReply = {
  /** The words the Student reads. */
  words: string;
  /** Each Widget the reply built, at its starting amounts. */
  built: SavedWidget[];
  /** The amounts it set on a Widget on screen. */
  amountsSet: AmountSet[];
};

/**
 * Reads the Chatbot's reply against the Widgets on screen. Throws when the
 * reply holds a Widget the Building blocks cannot show, or names a Widget that
 * is not on screen.
 *
 * Of the changes to a Widget on screen, only setting an amount is taken, and
 * only on one of its sliders, inside the slider's range and on its step.
 * Anything else the reply sends a Widget on screen changes nothing: a fixed or
 * worked-out figure is never set.
 */
export function readReply(
  reply: string,
  onScreen: SavedWidget[] = [],
): ReadReply {
  const state = widgetProcessor().createState();
  for (const widget of onScreen) state.apply(widget.messages);
  const parts = widgetProcessor().parseResponse(reply, { state });

  const words = parts
    .flatMap((part) => (part.type === "text" ? [part.text.trim()] : []))
    .filter(Boolean)
    .join("\n\n");
  const messages = parts.flatMap((part) =>
    part.type === "a2ui" ? part.a2ui : [],
  );
  const created = new Set(
    messages.flatMap((message) =>
      "createSurface" in message ? [message.createSurface.surfaceId] : [],
    ),
  );
  const built = [...created].map((surfaceId) => {
    const widget = messages.filter(
      (message) => surfaceOf(message) === surfaceId,
    );
    return { surfaceId, messages: widget, amounts: startingAmounts(widget) };
  });
  const set = new Map<string, AmountSet>();
  for (const message of messages) {
    const widget = onScreen.find(
      ({ surfaceId }) => surfaceId === surfaceOf(message),
    );
    const amountSet = widget && amountSetBy(widget, message);
    // An amount set twice stands at the last.
    if (amountSet) {
      set.delete(`${amountSet.widget}/${amountSet.amount}`);
      set.set(`${amountSet.widget}/${amountSet.amount}`, amountSet);
    }
  }
  return { words, built, amountsSet: [...set.values()] };
}

/** The amount a message sets on a Widget on screen, if the Widget takes it. */
function amountSetBy(
  widget: SavedWidget,
  message: AgentToRendererMessage,
): AmountSet | undefined {
  if (!("updateDataModel" in message)) return undefined;
  const { path, value } = message.updateDataModel;
  const amount = path && /^\/([^/]+)$/.exec(path)?.[1];
  const control = amount && controlsOf(widget.messages).get(amount);
  if (!control || !holds(control, value)) return undefined;
  const { label } = control;
  return { widget: widget.surfaceId, amount: control.amount, label, to: value };
}

function surfaceOf(message: AgentToRendererMessage) {
  const [body] = Object.values(message).filter(
    (part): part is { surfaceId: string } =>
      typeof part === "object" && part !== null && "surfaceId" in part,
  );
  return body?.surfaceId;
}

/**
 * Checks a saved Widget again as it opens, and gives it as today's Building
 * blocks show it. A Widget saved under an older name of the set opens with
 * today's set, which holds everything the older one did. Gives nothing when
 * the Widget fails: its set has no name ValueIt knows, the Building blocks
 * cannot show it, or an amount on it is one no slider of it can hold.
 */
export function opened(saved: {
  surfaceId: string;
  messages: unknown;
  amounts: unknown;
}): SavedWidget | undefined {
  if (!Array.isArray(saved.messages)) return undefined;
  const messages: WidgetMessages = saved.messages.map((message) =>
    message?.createSurface &&
    buildingBlockSetNames.some(
      (name) => name === message.createSurface.catalogId,
    )
      ? {
          ...message,
          createSurface: {
            ...message.createSurface,
            catalogId: buildingBlocksId,
          },
        }
      : message,
  );
  const creates = messages.filter((message) => "createSurface" in message);
  if (
    creates.length !== 1 ||
    !messages.every((message) => surfaceOf(message) === saved.surfaceId)
  ) {
    return undefined;
  }
  try {
    validatePayload([buildingBlocks], messages);
  } catch {
    return undefined;
  }
  const amounts = keptTo(messages, saved.amounts);
  const keptAll =
    typeof saved.amounts === "object" &&
    saved.amounts !== null &&
    Object.keys(saved.amounts).length === Object.keys(amounts).length;
  return keptAll
    ? { surfaceId: saved.surfaceId, messages, amounts }
    : undefined;
}

/** Before exchanges kept their accepted Widgets, the original reply retained
 * the messages that created them. Ignore changes addressed to earlier Widgets. */
export function widgetsFromEarlierReply(reply: string | null): SavedWidget[] {
  if (!reply) return [];
  try {
    const { parser } = widgetProcessor();
    const messages = parser
      .unwrap(reply)
      .flatMap((part) =>
        part.type === "a2ui" ? parser.compile(part.a2uiRaw) : [],
      );
    return messages.flatMap((message) => {
      if (!("createSurface" in message)) return [];
      const surfaceId = message.createSurface.surfaceId;
      const widget = messages.filter((part) => surfaceOf(part) === surfaceId);
      const saved = {
        surfaceId,
        messages: widget,
        amounts: startingAmounts(widget),
      };
      return opened(saved) ? [saved] : [];
    });
  } catch {
    return [];
  }
}
