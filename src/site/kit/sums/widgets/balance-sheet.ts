// W2 · The cart's balance sheet. Every figure as the Plan works it out.

import type { StacksPicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["balance-sheet"];

export function balanceSheetFigures(values: Values) {
  const bankLoan = values.loan;
  const cart = 4_000;
  const valueLost = rule("smaller", values.lost, bankLoan);
  const coffeeMachine = rule("subtract", bankLoan, valueLost);
  const cash = rule("subtract", values.own, cart);
  const owns = rule("add", cart, coffeeMachine, cash);
  const leftForMaya = rule("subtract", owns, bankLoan);
  const owesAndLeft = rule("add", bankLoan, leftForMaya);
  return {
    "Bank loan": bankLoan,
    "Maya's own money": values.own,
    "Value lost on the machine in a breakdown": values.lost,
    Cart: cart,
    "Value lost": valueLost,
    "Coffee machine": coffeeMachine,
    Cash: cash,
    Owns: owns,
    "Left for Maya": leftForMaya,
    "Owes + what's left": owesAndLeft,
  };
}

export function balanceSheet(values: Values): StacksPicture {
  const f = balanceSheetFigures(values);
  return {
    kind: "stacks",
    date: w.date,
    equal: true,
    stacks: [
      {
        key: "owns",
        name: w.owns,
        total: f.Owns,
        amounts: [
          {
            key: "cash",
            name: w.cash,
            value: f.Cash,
            series: "cash",
            group: w.groups.current,
          },
          {
            key: "cart",
            name: w.cart,
            value: f.Cart,
            series: "cart",
            group: w.groups.fixed,
          },
          {
            key: "machine",
            name: w.machine,
            value: f["Coffee machine"],
            series: "machine",
            group: w.groups.fixed,
          },
        ],
      },
      {
        key: "owes-and-left",
        name: w.owesAndLeft,
        total: f["Owes + what's left"],
        amounts: [
          {
            key: "equity",
            name: w.equity,
            value: f["Left for Maya"],
            series: "equity",
            group: w.groups.equity,
          },
          {
            key: "owes",
            name: w.owes,
            value: f["Bank loan"],
            series: "owes",
            group: w.groups.debt,
          },
        ],
      },
    ],
  };
}
