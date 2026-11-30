// W1 · Who paid for the cart: the bank first, up to what it is owed; Maya
// whatever is left, which can be nothing.

import type { SplitPicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const w = words["sale-split"];

export function saleSplitFigures(values: Values) {
  const bankLoan = values.loan;
  const price = values.price;
  const mayasMoney = 6_000;
  const bankGets = rule("smaller", price, bankLoan);
  const banksLoss = rule("subtract", bankLoan, bankGets);
  const mayaGets = rule("subtract", price, bankGets);
  const mayasGainOrLoss = rule("subtract", mayaGets, mayasMoney);
  return {
    "Bank loan": bankLoan,
    "Price the company sells for": price,
    "Maya's money": mayasMoney,
    "Bank gets": bankGets,
    "Bank's loss": banksLoss,
    "Maya gets": mayaGets,
    "Maya's gain or loss": mayasGainOrLoss,
  };
}

export function saleSplit(values: Values): SplitPicture {
  const f = saleSplitFigures(values);
  return {
    kind: "split",
    whole: {
      key: "price",
      name: w.price,
      value: f["Price the company sells for"],
      series: "cart",
    },
    shares: [
      {
        key: "bank.gets",
        who: w.bank,
        name: w.bankGets,
        value: f["Bank gets"],
        series: "owes",
        putIn: {
          key: "bank.owes",
          name: w.bankPutIn,
          value: f["Bank loan"],
          series: "owes",
        },
        beside: {
          key: "bank.loss",
          name: w.bankLoss,
          value: f["Bank's loss"],
          series: "owes",
        },
      },
      {
        key: "maya.gets",
        who: w.maya,
        name: w.mayaGets,
        value: f["Maya gets"],
        series: "equity",
        putIn: {
          key: "maya.equity",
          name: w.mayaPutIn,
          value: f["Maya's money"],
          series: "equity",
        },
        beside: {
          key: "maya.result",
          name: w.mayaGainOrLoss,
          value: f["Maya's gain or loss"],
          series: "equity",
        },
      },
    ],
  };
}
