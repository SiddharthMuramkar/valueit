// W4 · First day to last day: the day-one balance sheet, the year's cash as
// a bridge, and the year-end balance sheet, worked out as the Plan does.

import type { Amount, BridgePicture, StacksPicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";
import { theYear, yearFigures } from "./income";

const w = words["cash-bridge"];

const dayOne = {
  cart: 4_000,
  machine: 5_000,
  cash: 2_000,
  owes: 5_000,
  left: 6_000,
} as const;

const fixed = {
  costOfSales: 14_000,
  rent: 8_500,
  wearOnCart: 1_000,
  wearOnMachine: 1_000,
  rate: 10,
} as const;

export function cashBridgeFigures(values: Values) {
  const ownsOnDayOne = rule("add", dayOne.cart, dayOne.machine, dayOne.cash);
  const owesAndLeftOnDayOne = rule("add", dayOne.owes, dayOne.left);
  const wear = rule("add", fixed.wearOnCart, fixed.wearOnMachine);
  const year = yearFigures({
    sales: values.sales,
    costOfSales: fixed.costOfSales,
    rent: fixed.rent,
    loan: dayOne.owes,
    rate: fixed.rate,
  });
  const operations = rule("add", year.netIncome, wear);
  const investing = rule("subtract", 0, values.grinder);
  const financing = rule("subtract", 0, values.repaid, values.paid);
  const cashAtEnd = rule("add", dayOne.cash, operations, investing, financing);
  const changeInCash = rule("subtract", cashAtEnd, dayOne.cash);
  const cartAtEnd = rule("subtract", dayOne.cart, fixed.wearOnCart);
  const machineAtEnd = rule("subtract", dayOne.machine, fixed.wearOnMachine);
  const owesAtEnd = rule("subtract", dayOne.owes, values.repaid);
  const profitKept = rule("subtract", year.netIncome, values.paid);
  const leftAtEnd = rule("add", dayOne.left, profitKept);
  const ownsAtEnd = rule(
    "add",
    cartAtEnd,
    machineAtEnd,
    values.grinder,
    cashAtEnd,
  );
  const owesAndLeftAtEnd = rule("add", owesAtEnd, leftAtEnd);
  return {
    Sales: values.sales,
    "Grinder's price": values.grinder,
    "Loan repaid": values.repaid,
    "Paid to Maya": values.paid,
    "Cart on day one": dayOne.cart,
    "Coffee machine on day one": dayOne.machine,
    "Cash at the start": dayOne.cash,
    "Owes the bank on day one": dayOne.owes,
    "Left for Maya on day one": dayOne.left,
    "Cost of the coffee sold": fixed.costOfSales,
    "Pitch rent and permit": fixed.rent,
    Marketing: year.marketing,
    "Wear on the cart": fixed.wearOnCart,
    "Wear on the machine": fixed.wearOnMachine,
    "Interest rate": fixed.rate,
    "Tax rate": theYear.taxRate,
    "Owns on day one": ownsOnDayOne,
    "Owes + what's left on day one": owesAndLeftOnDayOne,
    Wear: wear,
    "Gross profit": year.grossProfit,
    "Operating profit": year.operatingProfit,
    Interest: year.interest,
    "Taxable income": year.taxableIncome,
    Tax: year.tax,
    "Net income": year.netIncome,
    "Cash from operations": operations,
    "Cash for investing": investing,
    "Cash for financing": financing,
    "Cash at the end": cashAtEnd,
    "Change in cash": changeInCash,
    "Cart at the year's end": cartAtEnd,
    "Coffee machine at the year's end": machineAtEnd,
    "Owes the bank at the year's end": owesAtEnd,
    "Profit kept": profitKept,
    "Left for Maya at the year's end": leftAtEnd,
    "Owns at the year's end": ownsAtEnd,
    "Owes + what's left at the year's end": owesAndLeftAtEnd,
  };
}

function sheet(
  prefix: string,
  date: string,
  owns: { cart: number; machine: number; grinder?: number; cash: number },
  owes: number,
  left: number,
  totals: { owns: number; owesAndLeft: number },
): StacksPicture {
  const amount = (
    key: string,
    name: string,
    value: number,
    series: Amount["series"],
    group: string,
  ): Amount => ({ key: `${prefix}.${key}`, name, value, series, group });
  return {
    kind: "stacks",
    date,
    equal: true,
    stacks: [
      {
        key: `${prefix}.owns`,
        name: w.owns,
        total: totals.owns,
        amounts: [
          {
            ...amount("cash", w.cash, owns.cash, "cash", w.groups.current),
            belowZero: words.overdrawn,
          },
          // At the year's end, bottom-up: Cash, Grinder, Cart, Coffee machine.
          ...(owns.grinder === undefined
            ? []
            : [
                amount(
                  "grinder",
                  w.grinder,
                  owns.grinder,
                  "grinder",
                  w.groups.fixed,
                ),
              ]),
          amount("cart", w.cart, owns.cart, "cart", w.groups.fixed),
          amount("machine", w.machine, owns.machine, "machine", w.groups.fixed),
        ],
      },
      {
        key: `${prefix}.owes-and-left`,
        name: w.owesAndLeft,
        total: totals.owesAndLeft,
        amounts: [
          amount("equity", w.equity, left, "equity", w.groups.equity),
          amount("owes", w.owes, owes, "owes", w.groups.debt),
        ],
      },
    ],
  };
}

export function cashBridge(values: Values): BridgePicture {
  const f = cashBridgeFigures(values);
  return {
    kind: "bridge",
    profit: {
      key: "net-income",
      name: w.netIncome,
      value: f["Net income"],
      series: "profit",
    },
    start: {
      key: "start.cash",
      name: w.cashAtStart,
      value: f["Cash at the start"],
      series: "cash",
    },
    steps: [
      {
        key: "operations",
        name: w.operations,
        value: f["Cash from operations"],
        series: "cash",
        parts: [
          {
            key: "operations.net-income",
            name: w.netIncome,
            value: f["Net income"],
            series: "profit",
          },
          {
            key: "operations.wear",
            name: w.wearAddedBack,
            value: f.Wear,
            series: "costs",
          },
        ],
      },
      {
        key: "investing",
        name: w.investing,
        value: f["Cash for investing"],
        series: "cash",
        parts: [
          {
            key: "investing.grinder",
            name: w.grinderBought,
            value: f["Cash for investing"],
            series: "grinder",
          },
        ],
      },
      {
        key: "financing",
        name: w.financing,
        value: f["Cash for financing"],
        series: "cash",
        parts: [
          {
            key: "financing.owes",
            name: w.loanRepaid,
            value: -f["Loan repaid"],
            series: "owes",
          },
          {
            key: "financing.equity",
            name: w.paidToMaya,
            value: -f["Paid to Maya"],
            series: "equity",
          },
        ],
      },
    ],
    end: {
      key: "end.cash",
      name: w.cashAtEnd,
      value: f["Cash at the end"],
      series: "cash",
      belowZero: words.overdrawn,
    },
    sheets: {
      before: sheet(
        "day-one",
        w.dayOne,
        {
          cart: f["Cart on day one"],
          machine: f["Coffee machine on day one"],
          cash: f["Cash at the start"],
        },
        f["Owes the bank on day one"],
        f["Left for Maya on day one"],
        {
          owns: f["Owns on day one"],
          owesAndLeft: f["Owes + what's left on day one"],
        },
      ),
      after: sheet(
        "year-end",
        w.yearEnd,
        {
          cart: f["Cart at the year's end"],
          machine: f["Coffee machine at the year's end"],
          grinder: f["Grinder's price"],
          cash: f["Cash at the end"],
        },
        f["Owes the bank at the year's end"],
        f["Left for Maya at the year's end"],
        {
          owns: f["Owns at the year's end"],
          owesAndLeft: f["Owes + what's left at the year's end"],
        },
      ),
    },
  };
}
