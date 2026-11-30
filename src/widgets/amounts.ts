// The amounts on a Widget: what can change on it. Each is held in the Widget's
// data model under the name its slider is bound to, and only a slider's own
// amount, inside its range and on its step, can stand there. That holds for the
// amounts the Student leaves, for the ones the Chatbot sets, and for the ones a
// saved Widget opens with.

import { z } from "zod";
import { isSwitchBlock, type WidgetMessages } from "./building-blocks";

/** A Widget's amounts, by the name each slider is bound to: `{ loan: 600 }`. */
export type Amounts = Record<string, number | string>;

/** The amounts of each Widget on screen, by the Widget's surface id. */
export type AmountsOnScreen = Record<string, Amounts>;

export const widgetAmounts: z.ZodType<Amounts> = z.record(
  z.string(),
  z.union([z.number().finite(), z.string()]),
);

/**
 * The amounts the browser sends from the Widgets on screen. Which of them may
 * stand on a Widget is the server's to decide.
 */
export const amountsOnScreen: z.ZodType<AmountsOnScreen> = z.record(
  z.string(),
  widgetAmounts,
);

/** A Widget, as saved: the messages that built it and the amounts on it now. */
export type SavedWidget = {
  surfaceId: string;
  /** A tab built in response to the Student, beside the Lesson's own Widget. */
  builtForYou?: boolean;
  messages: WidgetMessages;
  amounts: Amounts;
};

/** An amount the Chatbot set on a Widget on screen. */
export type AmountSet = {
  /** The Widget's surface id. */
  widget: string;
  /** The amount's name. */
  amount: string;
  /** Its slider's label, as the Student sees it. */
  label: string;
  to: number;
};

/** A slider on a Widget, bound to one amount, with its range and step. */
export type Control = {
  amount: string;
  label: string;
  min: number;
  max: number;
  step: number;
};

/** The Widget's current pieces. An A2UI component update replaces the earlier piece with that id. */
export function piecesOf(messages: WidgetMessages) {
  const pieces = new Map<string, Record<string, unknown>>();
  for (const message of messages) {
    const components =
      "updateComponents" in message
        ? message.updateComponents.components
        : "createSurface" in message
          ? (message.createSurface.components ?? [])
          : [];
    for (const piece of components) pieces.set(piece.id, piece);
  }
  return pieces;
}

/** The sliders of a Widget, by the name of the amount each is bound to. */
export function controlsOf(widget: WidgetMessages): Map<string, Control> {
  const controls = new Map<string, Control>();
  for (const piece of piecesOf(widget).values()) {
    const control = asControl(piece);
    if (control) controls.set(control.amount, control);
  }
  return controls;
}

/** The choices a two-way switch can hold, by its data model key. */
export function switchesOf(widget: WidgetMessages) {
  const choices = new Map<string, string[]>();
  for (const piece of piecesOf(widget).values()) {
    if (!isSwitchBlock(piece.component) || !Array.isArray(piece.sides))
      continue;
    const value = piece.value;
    const key = amountAt(
      value && typeof value === "object" && "@path" in value
        ? value["@path"]
        : undefined,
    );
    if (key)
      choices.set(
        key,
        piece.sides.map((side) => side.option),
      );
  }
  return choices;
}
export function inputNames(widget: WidgetMessages) {
  return new Set([...controlsOf(widget).keys(), ...switchesOf(widget).keys()]);
}

export function asControl(
  component: Record<string, unknown>,
): Control | undefined {
  const { component: block, label, value, min, max, step } = component;
  const bound =
    typeof value === "object" && value !== null && "@path" in value
      ? value["@path"]
      : undefined;
  const amount = amountAt(bound);
  if (
    block !== "AmountSlider" ||
    amount === undefined ||
    typeof label !== "string" ||
    typeof min !== "number" ||
    typeof max !== "number" ||
    typeof step !== "number"
  ) {
    return undefined;
  }
  return { amount, label, min, max, step };
}

/**
 * The name of the amount a data model path points at. Only a top-level path
 * names one: "/loan" is the amount loan.
 */
export function amountAt(path: unknown) {
  return typeof path === "string" ? /^\/([^/]+)$/.exec(path)?.[1] : undefined;
}

/** Whether a slider can hold a value: a figure inside its range and on its step. */
export function holds(control: Control, value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (value < control.min || value > control.max) return false;
  const steps = (value - control.min) / control.step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

/**
 * The amounts out of `sent` that may stand on the Widget: only those its
 * sliders can hold. Anything else is left out.
 */
export function keptTo(widget: WidgetMessages, sent: unknown): Amounts {
  if (typeof sent !== "object" || sent === null) return {};
  const controls = controlsOf(widget);
  const choices = switchesOf(widget);
  return Object.fromEntries(
    Object.entries(sent).filter(([amount, value]) => {
      const control = controls.get(amount);
      return control !== undefined
        ? holds(control, value)
        : typeof value === "string" && choices.get(amount)?.includes(value);
    }),
  );
}

/** The amounts on each of the Widgets, by surface id. */
export function amountsOf(widgets: SavedWidget[]): AmountsOnScreen {
  return Object.fromEntries(
    widgets.map(({ surfaceId, amounts }) => [surfaceId, amounts]),
  );
}

/** The amounts a Widget starts at, as the messages that built it set them. */
export function startingAmounts(widget: WidgetMessages): Amounts {
  let model: Record<string, unknown> = {};
  for (const message of widget) {
    if ("createSurface" in message) {
      model = { ...message.createSurface.dataModel };
    }
    if (!("updateDataModel" in message)) continue;
    const { path = "/", value } = message.updateDataModel;
    if (path === "/") {
      model = typeof value === "object" && value !== null ? { ...value } : {};
    } else {
      const amount = amountAt(path);
      if (amount) model[amount] = value;
    }
  }
  return keptTo(widget, model);
}

/** A Widget event must come from a button that actually belongs to this saved Widget. */
export function hasChatbotControl(messages: WidgetMessages, label: string) {
  return [...piecesOf(messages).values()].some(
    (piece) => piece.component === "AskChatbot" && piece.label === label,
  );
}
