// W7 · Two carts, two ways of paying: the same year, one cart with no loan
// and one with the loan the Student sets, at 10%.

import type { SideBySidePicture, Values } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";
import { theYear, yearFigures, yearLines } from "./income";

const w = words["two-ways-of-paying"];

const year = {
  sales: 40_000,
  costOfSales: 14_000,
  rent: 8_500,
  rate: 10,
} as const;

export function twoWaysOfPayingFigures(values: Values) {
  const a = yearFigures({ ...year, loan: 0 });
  const b = yearFigures({ ...year, loan: values.loan });
  // The Plan's own working: cart A's interest is fixed at 0.
  const cartAsInterest = 0;
  const cartAsTaxableIncome = rule(
    "subtract",
    a.operatingProfit,
    cartAsInterest,
  );
  return {
    a,
    b,
    named: {
      "Loan on cart B": values.loan,
      Sales: year.sales,
      "Cost of the coffee sold": year.costOfSales,
      "Pitch rent and permit": year.rent,
      Marketing: theYear.marketing,
      Wear: theYear.wear,
      "Interest rate": year.rate,
      "Tax rate": theYear.taxRate,
      "Cart A's interest": cartAsInterest,
      "Gross profit": a.grossProfit,
      "Operating profit": a.operatingProfit,
      "Cart A's taxable income": cartAsTaxableIncome,
      "Cart A's tax": a.tax,
      "Cart A's net income": a.netIncome,
      "Cart B's interest": b.interest,
      "Cart B's taxable income": b.taxableIncome,
      "Cart B's tax": b.tax,
      "Cart B's net income": b.netIncome,
    },
  };
}

export function twoWaysOfPaying(values: Values): SideBySidePicture {
  const { a, b } = twoWaysOfPayingFigures(values);
  return {
    kind: "side-by-side",
    cases: [
      {
        key: "a",
        name: w.cartA,
        picture: { kind: "step-down", lines: yearLines(a, "a.") },
      },
      {
        key: "b",
        name: w.cartB,
        picture: { kind: "step-down", lines: yearLines(b, "b.") },
      },
    ],
  };
}
