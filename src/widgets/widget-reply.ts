// The server's side of Widgets: what the Chatbot is told about the Building
// blocks, the check on a reply before anything of it is shown, reading it into
// words, the Widget it built and the amounts it set, and checking a saved
// Widget again as it opens. A reply is read whole, so nothing of a Widget
// leaves the server until all of it is in and has passed.

import {
  A2uiError,
  A2uiGenerator,
  type A2uiRequestProcessor,
  Catalog,
  CatalogConfig,
  DirectJsonFormatFactory,
  type SurfaceModel,
  validatePayload,
} from "@a2ui/agent";
import type { AgentToRendererMessage } from "@a2ui/web_core/v1_0";
import type { z } from "zod";
import type { Citation } from "@/lesson-attempts/exchange";
import type { LessonPlan } from "@/lesson-plans/read-lesson-plan";
import {
  type AmountSet,
  amountAt,
  controlsOf,
  holds,
  inputNames,
  keptTo,
  piecesOf,
  type SavedWidget,
  startingAmounts,
} from "./amounts";
import {
  type BlockStacksApi,
  buildingBlockApis,
  buildingBlockInstructions,
  buildingBlockSetNames,
  buildingBlocksId,
  childRows,
  financeRuleApis,
  isStackBlock,
  isSwitchBlock,
  readRegisteredPiece,
  rowsTakenBy,
  type WidgetMessages,
  widgetPaneRows,
} from "./building-blocks";
import type { FinanceRuleName } from "./finance-rules";

/** The Building blocks with these finance rules, for a reply's check or for the model. */
const catalogWith = (rules: typeof financeRuleApis) =>
  new Catalog(buildingBlocksId, "1.0", buildingBlockApis, rules, {
    instructions: buildingBlockInstructions,
  });

const processorFor = (catalog: ReturnType<typeof catalogWith>) =>
  new A2uiGenerator(
    [new CatalogConfig(catalog)],
    undefined,
    new DirectJsonFormatFactory(),
  ).createProcessor({ supportedCatalogIds: [buildingBlocksId] });

/** Every block and every finance rule: the set a reply is read against. */
const buildingBlocks = catalogWith(financeRuleApis);

let processor: A2uiRequestProcessor | undefined;

function widgetProcessor() {
  processor ??= processorFor(buildingBlocks);
  return processor;
}

/**
 * The finance rules every turn is told of, whatever its Lesson Plan names.
 * The rest are told only to a turn whose Plan's tables name them, so a rule
 * added for one Lesson costs no other Lesson's turns anything.
 */
const baseFinanceRules: readonly FinanceRuleName[] = [
  "add",
  "subtract",
  "smaller",
  "percentage",
  "tax",
  "presentValue",
  "presentValueOfPayments",
];

/** The description for each set of finance rules, by their names. */
const descriptions = new Map<string, string>();

/**
 * The description of the Building blocks that goes to the Chatbot with each
 * turn: every block, the base finance rules and those the turn's Lesson Plan
 * names in its tables, and how a reply carries a Widget. A reply is still read
 * against every finance rule.
 */
export function describeBuildingBlocks(plan: Pick<LessonPlan, "widgetBriefs">) {
  const named = new Set<string>(baseFinanceRules);
  for (const brief of plan.widgetBriefs) {
    for (const worked of brief.amounts) {
      if (worked.kind === "rule") named.add(worked.rule);
    }
  }
  const rules = financeRuleApis.filter(({ name }) => named.has(name));
  const key = rules.map(({ name }) => name).join(" ");
  let description = descriptions.get(key);
  if (description === undefined) {
    description = processorFor(catalogWith(rules)).promptSnippet;
    descriptions.set(key, description);
  }
  return description;
}

/** What a reply that has passed the Widget check comes to. */
export type ReadReply = {
  /** The words the Student reads. */
  words: string;
  citations: Citation[];
  /** Each Widget the reply built, at its starting amounts. */
  built: SavedWidget[];
  /** The amounts it set on a Widget on screen. */
  amountsSet: AmountSet[];
};

/**
 * A reply as checked: the words the Student reads, with the Widget it built
 * and the amounts it set if it passed. A Widget that failed is not handed on,
 * only why it failed.
 */
export type CheckedReply =
  | (ReadReply & { failed?: never })
  | {
      words: string;
      citations: Citation[];
      failed: string;
      built?: never;
      amountsSet?: never;
    };

/**
 * Checks the Chatbot's reply against the Widgets on screen before anything of
 * it is shown: the Widget it builds against the Building blocks, against what
 * is on screen, and against ValueIt's rules. OpenAI's own report that a reply
 * was cut short is read at the AI services boundary: such a reply never
 * reaches the check.
 *
 * A changed piece is checked with its whole surface. Only an existing
 * amount may be set, within its range and on its step.
 */
export function checkReply(
  reply: string,
  onScreen: SavedWidget[] = [],
  cited: Citation[] = [],
): CheckedReply {
  const { parser } = widgetProcessor();
  const parts = parser.unwrap(reply);
  let words = "";
  let read = 0;
  const citations: Citation[] = [];
  for (const part of parts) {
    // Advance past the markup too: text following a Widget can also appear
    // inside its payload, where a citation can never be shown.
    const text = part.type === "text" ? part.text.trim() : part.a2uiRaw;
    if (!text) continue;
    const at = reply.indexOf(text, read);
    if (at >= 0) read = at + text.length;
    if (part.type !== "text") continue;
    if (words) words += "\n\n";
    const moved = words.length - at;
    for (const { start, end, ...page } of cited) {
      if (at < 0 || start < at || end > at + text.length) continue;
      citations.push({ ...page, start: start + moved, end: end + moved });
    }
    words += text;
  }
  if (!parts.some((part) => part.type === "a2ui")) {
    return { words, citations, built: [], amountsSet: [] };
  }

  const state = widgetProcessor().createState();
  for (const widget of onScreen) {
    state.apply(widget.messages);
    for (const [amount, value] of Object.entries(widget.amounts)) {
      state.getSurface(widget.surfaceId)?.dataModel.set(`/${amount}`, value);
    }
  }
  let messages: WidgetMessages;
  try {
    messages = widgetProcessor()
      .parseResponse(reply, { state })
      .flatMap((part) => (part.type === "a2ui" ? part.a2ui : []));
  } catch (error) {
    if (error instanceof A2uiError)
      return { words, citations, failed: error.message };
    throw error;
  }

  const created = [
    ...new Set(
      messages.flatMap((message) =>
        "createSurface" in message ? [message.createSurface.surfaceId] : [],
      ),
    ),
  ];
  const changed = onScreen.filter(({ surfaceId }) =>
    messages.some(
      (message) =>
        "updateComponents" in message &&
        message.updateComponents.surfaceId === surfaceId,
    ),
  );
  const failures = againstTheScreen(messages, created, onScreen);
  const built: SavedWidget[] = [];
  for (const surfaceId of [...created, ...changed.map((w) => w.surfaceId)]) {
    const surface = state.getSurface(surfaceId);
    if (!surface) {
      failures.push(`The changed Widget "${surfaceId}" must stay on screen.`);
      continue;
    }
    const prior = changed.find((w) => w.surfaceId === surfaceId);
    if (!prior) {
      failures.push(...brokenRules(surface));
      const widget = messages.filter(
        (message) => surfaceOf(message) === surfaceId,
      );
      built.push({
        surfaceId,
        messages: widget,
        amounts: startingAmounts(widget),
      });
      continue;
    }
    // Materialise the complete checked surface. An update replaces a component
    // by id. Reopening must see only its current controls and figures.
    const create = prior.messages.find((m) => "createSurface" in m);
    if (!create) {
      failures.push(
        `The Widget "${surfaceId}" is missing its createSurface message.`,
      );
      continue;
    }
    const revisedControls = inputNames([
      ...prior.messages,
      ...messages.filter((message) => surfaceOf(message) === surfaceId),
    ]);
    for (const old of inputNames(prior.messages)) {
      if (!revisedControls.has(old)) surface.dataModel.delete(`/${old}`);
    }
    failures.push(...brokenRules(surface));
    const components = [...surface.componentsModel.values].map(
      (c) => c.componentTree,
    );
    if (changesExistingFigures(prior, components)) {
      failures.push(
        "A piece cannot set a fixed or worked-out figure. Bind it to its finance rule or set an existing control.",
      );
    }
    const amounts = surface.dataModel.get("/");
    const widget: WidgetMessages = [
      {
        ...create,
        createSurface: {
          ...create.createSurface,
          catalogId: buildingBlocksId,
          components,
          dataModel: amounts,
        },
      },
    ];
    const kept = keptTo(widget, amounts);
    if (Object.keys(kept).length !== Object.keys(amounts ?? {}).length) {
      failures.push(
        "The changed Widget must keep every amount inside its range and on its step.",
      );
    }
    const preserved = keptTo(widget, prior.amounts);
    for (const amount of Object.keys(kept)) {
      if (amount in prior.amounts && !(amount in preserved)) {
        failures.push(
          `The changed control for ${amount} cannot keep the Student's current amount.`,
        );
      }
    }
    built.push({
      ...prior,
      messages: widget,
      amounts: { ...kept, ...preserved },
    });
  }
  if (failures.length > 0)
    return { words, citations, failed: failures.join("\n") };
  const set = new Map<string, AmountSet>();
  for (const message of messages) {
    const widget = onScreen.find(
      ({ surfaceId }) => surfaceId === surfaceOf(message),
    );
    if (!widget) continue;
    const changed = built.find(
      (builtWidget) => builtWidget.surfaceId === widget.surfaceId,
    );
    const amountSet = amountSetBy(changed ?? widget, message);
    // An amount set twice stands at the last.
    if (amountSet) {
      if (changed) changed.amounts[amountSet.amount] = amountSet.to;
      set.delete(`${amountSet.widget}/${amountSet.amount}`);
      set.set(`${amountSet.widget}/${amountSet.amount}`, amountSet);
    }
  }
  return { words, citations, built, amountsSet: [...set.values()] };
}

/** Changing the display cannot silently replace an existing block's figure with a literal. */
function changesExistingFigures(
  prior: SavedWidget,
  pieces: Record<string, unknown>[],
) {
  const original = piecesOf(prior.messages);
  for (const piece of pieces) {
    if (!isStackBlock(piece.component)) continue;
    const old = original.get(String(piece.id));
    if (!old || !isStackBlock(old.component)) continue;
    const before = old.stacks as BlockStacks["stacks"];
    for (const stack of piece.stacks as BlockStacks["stacks"]) {
      const priorStack = before.find((s) => s.label === stack.label);
      if (!priorStack) continue;
      for (const [index, block] of stack.blocks.entries()) {
        const earlier =
          priorStack.blocks.find((b) => b.label === block.label) ??
          (priorStack.blocks.length === stack.blocks.length
            ? priorStack.blocks[index]
            : undefined);
        if (
          earlier &&
          typeof block.amount === "number" &&
          earlier.amount !== block.amount
        )
          return true;
      }
    }
  }
  return false;
}

/** The amount a message sets on a Widget on screen, if the Widget takes it. */
function amountSetBy(
  widget: SavedWidget,
  message: AgentToRendererMessage,
): AmountSet | undefined {
  if (!("updateDataModel" in message)) return undefined;
  const { path, value } = message.updateDataModel;
  const amount = amountAt(path);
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

/**
 * What a reply does against the Widgets on screen. A reply builds one new
 * Widget whole, and may set amounts on the Widget on screen. A message to a
 * Widget that is neither built by the reply nor on screen is refused by A2UI
 * itself, except one removing it.
 */
function againstTheScreen(
  messages: WidgetMessages,
  built: string[],
  onScreen: SavedWidget[],
) {
  const broken = messages.flatMap((message) =>
    "deleteSurface" in message &&
    !onScreen.some(
      ({ surfaceId }) => surfaceId === message.deleteSurface.surfaceId,
    )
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

  for (const { id, type, properties } of components) {
    if (!isSwitchBlock(type)) continue;
    const path = isPath(properties.value)
      ? pointer(properties.value["@path"])
      : undefined;
    const options = properties.sides.map(
      (side: { option: string }) => side.option,
    );
    if (
      !path ||
      !amountAt(path) ||
      !options.includes(dataModel.get(path)) ||
      new Set(options).size !== 2
    ) {
      broken.push(
        `The TwoWaySwitch "${id}" must bind a data model path to one of its two distinct options.`,
      );
    } else changed.add(path);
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
    if (!isStackBlock(type)) continue;
    for (const { label, total, blocks } of (properties as BlockStacks).stacks) {
      const moves = blocks.some(({ amount }) => typeof amount !== "number");
      if (typeof total === "number" && moves) {
        broken.push(
          `The stack "${label}" in the ${type} "${id}" has its total fixed at ${total}, though its blocks move: work the total out by calling the add finance rule.`,
        );
      }
    }
  }

  // What a block in a folder of its own checks of itself.
  for (const { id, type, properties } of components)
    broken.push(...checkRegisteredPiece(id, type, properties));

  // The Widget is not too big for its pane.
  const byId = new Map(components.map((c) => [c.id, c]));
  const rowsFor = (id: string): number => {
    const block = byId.get(id);
    if (!block) return 0;
    const { type, properties } = block;
    const sides =
      type === "SideBySide"
        ? properties.cases
        : isSwitchBlock(type)
          ? properties.sides
          : [];
    return (
      rowsTakenBy(type, properties) +
      Math.max(
        0,
        ...sides.map(({ child }: { child: string }) =>
          rowsTakenBy(byId.get(child)?.type ?? "", byId.get(child)?.properties),
        ),
      )
    );
  };
  const root = components.find((c) => c.type === "Widget");
  const rows = childRows<string | { id: string }>(
    root?.properties.children ?? [],
    root?.properties.pairedWithNext,
  ).reduce(
    (sum, row) =>
      sum +
      Math.max(...row.map((c) => rowsFor(typeof c === "string" ? c : c.id))),
    0,
  );
  // A piece its schema refuses takes rows past counting, and is wrong above.
  if (rows > widgetPaneRows && Number.isFinite(rows)) {
    broken.push(
      `The Widget is too big for the Widget pane: its Building blocks take ${rows} rows, and the pane holds ${widgetPaneRows}. Show fewer amounts or blocks.`,
    );
  }

  // Every amount a block reads is on screen. A slider's own amount is checked
  // above.
  for (const { id, type, properties } of components) {
    if (type === "AmountSlider" || isSwitchBlock(type)) continue;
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

/**
 * What is wrong with a piece of a block in a folder of its own, one line
 * each: what its block's own check finds, or, where its schema refuses it
 * even without the keys A2UI allows on every piece, why. Such a piece is
 * wrong in itself, so it never passes with its check skipped. Nothing for a
 * piece of any other block.
 */
export function checkRegisteredPiece(
  id: string,
  type: string,
  properties: unknown,
): string[] {
  const read = readRegisteredPiece(type, properties);
  if (!read) return [];
  if (read.refused !== undefined)
    return [`The ${type} "${id}" does not read as a ${type}: ${read.refused}.`];
  return read.api.check?.(id, read.props) ?? [];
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

/** Older exchanges lack the Widget that passed the check. Only reconstruct
 * independent builds that can still be verified from the recorded reply. */
export function widgetsFromEarlierReply(
  reply: string | null,
): SavedWidget[] | null {
  if (!reply) return null;
  try {
    const { parser } = widgetProcessor();
    const messages: WidgetMessages = parser
      .unwrap(reply)
      .flatMap((part) =>
        part.type === "a2ui" ? parser.compile(part.a2uiRaw) : [],
      );
    if (!messages.length) return [];
    const [create] = messages.filter((message) => "createSurface" in message);
    if (!create) return null;
    const original = {
      surfaceId: create.createSurface.surfaceId,
      messages,
      amounts: startingAmounts(messages),
    };
    // Retain the original catalog in the Note. Check the compatible replay
    // exactly as a fresh standalone build, including the finance rules.
    const compatible = opened(original);
    if (!compatible) return null;
    const checked = checkReply(
      `<a2ui-json>\n${JSON.stringify(compatible.messages)}\n</a2ui-json>`,
    );
    return checked.built?.length === 1 ? [original] : null;
  } catch {
    return null;
  }
}
