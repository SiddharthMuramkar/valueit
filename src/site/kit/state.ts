// What a Widget holds between renders: committed values, the last change and
// who made it, what the Chatbot points at, and what the handle lit.

import { snap } from "./sums/snap";
import type { Change, ControlDef, MovedBy, Values } from "./types";

export type WidgetState = {
  values: Values;
  /** The values before the last change, to see what moved. */
  before: Values | null;
  last: Change | null;
  pointed: string | null;
  lit: readonly string[];
};

export type WidgetAction =
  | { type: "set"; control: ControlDef; value: number; by: MovedBy }
  | { type: "point"; key: string | null }
  | { type: "highlight"; keys: readonly string[] }
  | { type: "reset"; start: Values };

export function startState(start: Values): WidgetState {
  return { values: start, before: null, last: null, pointed: null, lit: [] };
}

export function widgetReducer(
  state: WidgetState,
  action: WidgetAction,
): WidgetState {
  switch (action.type) {
    case "set": {
      const { control, by } = action;
      const value = snap(action.value, control);
      if (state.values[control.key] === value) return state;
      return {
        ...state,
        values: { ...state.values, [control.key]: value },
        before: state.values,
        last: { key: control.key, value, by },
      };
    }
    case "point":
      return state.pointed === action.key
        ? state
        : { ...state, pointed: action.key };
    case "highlight":
      return { ...state, lit: [...action.keys] };
    case "reset":
      return startState(action.start);
  }
}

/** Starting values, with any the page asks for snapped onto their controls. */
export function startingValues(
  controls: readonly ControlDef[],
  start: Readonly<Record<string, number>> = {},
): Values {
  return Object.fromEntries(
    controls.map((control) => [
      control.key,
      snap(start[control.key] ?? control.start, control),
    ]),
  );
}
