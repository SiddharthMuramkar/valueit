import { expect, test } from "vitest";
import { registry } from "@/site/kit/registry";
import { startingValues, startState, widgetReducer } from "@/site/kit/state";

const def = registry["balance-sheet"];
const [loan] = def.controls;
const start = startingValues(def.controls);

test("starts at the Plan's values, or where the page asks, on a step", () => {
  expect(start).toEqual({ loan: 5_000, own: 6_000, lost: 0 });
  expect(startingValues(def.controls, { loan: 2_400, own: 99_000 })).toEqual({
    loan: 2_000,
    own: 8_000,
    lost: 0,
  });
});

test("a move is snapped, remembered with who made it, and the values before it", () => {
  const moved = widgetReducer(startState(start), {
    type: "set",
    control: loan,
    value: 7_600,
    by: "chatbot",
  });
  expect(moved.values.loan).toBe(8_000);
  expect(moved.before).toEqual(start);
  expect(moved.last).toEqual({ key: "loan", value: 8_000, by: "chatbot" });
});

test("a move that changes nothing changes no state", () => {
  const state = startState(start);
  expect(
    widgetReducer(state, {
      type: "set",
      control: loan,
      value: 5_200,
      by: "student",
    }),
  ).toBe(state);
});

test("pointing, lighting and resetting", () => {
  let state = startState(start);
  state = widgetReducer(state, { type: "point", key: "loan" });
  state = widgetReducer(state, { type: "highlight", keys: ["equity"] });
  state = widgetReducer(state, {
    type: "set",
    control: loan,
    value: 0,
    by: "student",
  });
  expect(state.pointed).toBe("loan");
  expect(state.lit).toEqual(["equity"]);
  expect(widgetReducer(state, { type: "reset", start })).toEqual(
    startState(start),
  );
});
