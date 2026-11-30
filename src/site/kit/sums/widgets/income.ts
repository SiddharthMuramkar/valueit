// The cart's year, from sales down to net income, as W3, W4 and W7 work it
// out. Marketing, wear and the tax rate are the Plan's fixed figures.

import type { StepDownPicture, StepLine } from "../../types";
import { words } from "../../words";
import { rule } from "../rules";

const y = words["year-step-down"];

export type YearInputs = {
  sales: number;
  costOfSales: number;
  rent: number;
  /** What the cart owes the bank, interest is charged on. */
  loan: number;
  /** In points: 10 means 10%. */
  rate: number;
};

export const theYear = {
  marketing: 1_000,
  wear: 2_000,
  taxRate: 25,
} as const;

export function yearFigures({
  sales,
  costOfSales,
  rent,
  loan,
  rate,
}: YearInputs) {
  const { marketing, wear, taxRate } = theYear;
  const grossProfit = rule("subtract", sales, costOfSales);
  const operatingProfit = rule("subtract", grossProfit, rent, marketing, wear);
  const interest = rule("percentage", loan, rate);
  const taxableIncome = rule("subtract", operatingProfit, interest);
  const tax = rule("tax", taxableIncome, taxRate);
  const netIncome = rule("subtract", taxableIncome, tax);
  return {
    sales,
    costOfSales,
    rent,
    marketing,
    wear,
    grossProfit,
    operatingProfit,
    interest,
    taxableIncome,
    tax,
    netIncome,
  };
}

/** The year as a step-down, its keys prefixed for a case ("a.") or not. */
export function yearLines(
  f: ReturnType<typeof yearFigures>,
  prefix = "",
): StepDownPicture["lines"] {
  const line = (
    key: string,
    name: string,
    value: number,
    role: StepLine["role"],
    note?: string,
  ): StepLine => ({
    key: `${prefix}${key}`,
    name,
    value,
    role,
    series: role === "result" ? "equity" : role === "start" ? "cash" : "cart",
    ...(note ? { note } : {}),
  });
  return [
    line("sales", y.sales, f.sales, "start"),
    line("cost-of-sales", y.costOfSales, f.costOfSales, "cost"),
    line(
      "gross-profit",
      y.grossProfit,
      f.grossProfit,
      "result",
      y.notes.grossProfit,
    ),
    line("rent", y.rent, f.rent, "cost"),
    line("marketing", y.marketing, f.marketing, "cost"),
    line("wear", y.wear, f.wear, "cost"),
    line(
      "operating-profit",
      y.operatingProfit,
      f.operatingProfit,
      "result",
      y.notes.operatingProfit,
    ),
    { ...line("interest", y.interest, f.interest, "cost"), series: "owes" },
    line(
      "taxable-income",
      y.taxableIncome,
      f.taxableIncome,
      "result",
      y.notes.taxableIncome,
    ),
    line("tax", y.tax, f.tax, "cost"),
    line("net-income", y.netIncome, f.netIncome, "result", y.notes.netIncome),
  ];
}
