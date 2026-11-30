// W5 · What it cost, or what it might sell for now: the year-end balance
// sheet with the coffee machine at cost or at today's estimate.

import type { SwitchPicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["cost-or-estimate"];

/** The year-end balance sheet from W4 at its starting settings. */
const yearEnd = {
  cart: 3_000,
  grinder: 3_000,
  cash: 5_500,
  owes: 4_000,
} as const;

export function costOrEstimateFigures(values: Values) {
  const machineAtCost = 4_000;
  const leftAtCost = 11_500;
  const estimateAboveCost = rule("subtract", values.estimate, machineAtCost);
  const leftAtEstimate = rule("add", leftAtCost, estimateAboveCost);
  const atEstimate = values.recorded === 1;
  const machine = atEstimate ? values.estimate : machineAtCost;
  const left = atEstimate ? leftAtEstimate : leftAtCost;
  return {
    named: {
      Estimate: values.estimate,
      "Coffee machine at cost": machineAtCost,
      "Left for Maya at cost": leftAtCost,
      "Estimate above cost": estimateAboveCost,
      "Left for Maya at today's estimate": leftAtEstimate,
    },
    machine,
    left,
    owns: rule("add", yearEnd.cart, machine, yearEnd.grinder, yearEnd.cash),
    owesAndLeft: rule("add", yearEnd.owes, left),
  };
}

export function costOrEstimate(values: Values): SwitchPicture {
  const f = costOrEstimateFigures(values);
  const atEstimate = values.recorded === 1;
  return {
    kind: "switch",
    name: w.switchName,
    options: w.options,
    chosen: atEstimate ? 1 : 0,
    ...(atEstimate
      ? {
          faces: { machine: w.face },
          was: {
            machine: f.named["Coffee machine at cost"],
            equity: f.named["Left for Maya at cost"],
          },
        }
      : {}),
    aside: [
      {
        key: "estimate",
        name: w.estimate,
        value: f.named.Estimate,
        series: "machine",
      },
    ],
    sheet: {
      kind: "stacks",
      date: w.date,
      equal: true,
      stacks: [
        {
          key: "owns",
          name: w.owns,
          total: f.owns,
          amounts: [
            {
              key: "cash",
              name: w.cash,
              value: yearEnd.cash,
              series: "cash",
              group: w.groups.current,
            },
            {
              key: "grinder",
              name: w.grinder,
              value: yearEnd.grinder,
              series: "grinder",
              group: w.groups.fixed,
            },
            {
              key: "cart",
              name: w.cart,
              value: yearEnd.cart,
              series: "cart",
              group: w.groups.fixed,
            },
            {
              key: "machine",
              name: w.machine,
              value: f.machine,
              series: "machine",
              group: w.groups.fixed,
            },
          ],
        },
        {
          key: "owes-and-left",
          name: w.owesAndLeft,
          total: f.owesAndLeft,
          amounts: [
            {
              key: "equity",
              name: w.equity,
              value: f.left,
              series: "equity",
              group: w.groups.equity,
            },
            {
              key: "owes",
              name: w.owes,
              value: yearEnd.owes,
              series: "owes",
              group: w.groups.debt,
            },
          ],
        },
      ],
    },
  };
}
