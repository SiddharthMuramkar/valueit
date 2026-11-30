// W6 · Two carts, two machines: both balance sheets record the machine at
// what was paid, whatever a buyer would pay for it today.

import type { Amount, Case, SideBySidePicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["two-machines"];

export function twoMachinesFigures() {
  const cart = 4_000;
  const coffeeMachine = 5_000;
  const cash = 2_000;
  const owesTheBank = 5_000;
  const owns = rule("add", cart, coffeeMachine, cash);
  const leftForMaya = rule("subtract", owns, owesTheBank);
  return {
    Cart: cart,
    "Coffee machine": coffeeMachine,
    Cash: cash,
    "Owes the bank": owesTheBank,
    Owns: owns,
    "Left for Maya": leftForMaya,
  };
}

function cart(key: string, name: string, buyerWouldPay: number): Case {
  const f = twoMachinesFigures();
  const amount = (
    concept: string,
    label: string,
    value: number,
    series: Amount["series"],
    group: string,
  ): Amount => ({
    key: `${key}.${concept}`,
    name: label,
    value,
    series,
    group,
  });
  return {
    key,
    name,
    tickOn: `${key}.machine`,
    aside: [
      {
        key: `${key}.buyer`,
        name: w.buyerWouldPay,
        value: buyerWouldPay,
        series: "machine",
      },
    ],
    picture: {
      kind: "stacks",
      equal: true,
      stacks: [
        {
          key: `${key}.owns`,
          name: w.owns,
          total: f.Owns,
          amounts: [
            amount("cash", w.cash, f.Cash, "cash", w.groups.current),
            amount("cart", w.cart, f.Cart, "cart", w.groups.fixed),
            amount(
              "machine",
              w.machine,
              f["Coffee machine"],
              "machine",
              w.groups.fixed,
            ),
          ],
        },
        {
          key: `${key}.owes-and-left`,
          name: w.owesAndLeft,
          total: rule("add", f["Owes the bank"], f["Left for Maya"]),
          amounts: [
            amount(
              "equity",
              w.equity,
              f["Left for Maya"],
              "equity",
              w.groups.equity,
            ),
            amount("owes", w.owes, f["Owes the bank"], "owes", w.groups.debt),
          ],
        },
      ],
    },
  };
}

export function twoMachines(values: Values): SideBySidePicture {
  return {
    kind: "side-by-side",
    note: w.note,
    cases: [
      cart("top", w.top, values.top),
      cart("often", w.often, values.often),
    ],
  };
}
