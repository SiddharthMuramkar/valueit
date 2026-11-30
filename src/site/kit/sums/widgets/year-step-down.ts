// W3 · The cart's year, line by line.

import type { Series, StepDownPicture, StepLine, Values } from "../../types";
import { words } from "../../words";
import { theYear, yearFigures, yearLines } from "./income";

const loan = 5_000;

export function yearStepDownFigures(values: Values) {
  const f = yearFigures({
    sales: values.sales,
    costOfSales: values.costOfSales,
    rent: values.rent,
    loan,
    rate: values.rate,
  });
  return {
    figures: f,
    named: {
      Sales: f.sales,
      "Cost of the coffee sold": f.costOfSales,
      "Pitch rent and permit": f.rent,
      "Interest rate on the loan": values.rate,
      Marketing: f.marketing,
      Wear: f.wear,
      Loan: loan,
      "Tax rate": theYear.taxRate,
      "Gross profit": f.grossProfit,
      "Operating profit": f.operatingProfit,
      Interest: f.interest,
      "Taxable income": f.taxableIncome,
      Tax: f.tax,
      "Net income": f.netIncome,
    },
  };
}

/** Sales, every cost (interest and tax too) and every profit line in its own colour. */
const seriesOf: Record<StepLine["role"], Series> = {
  start: "sales",
  cost: "costs",
  result: "profit",
};

export function yearStepDown(values: Values): StepDownPicture {
  return {
    kind: "step-down",
    date: words["year-step-down"].date,
    lines: yearLines(yearStepDownFigures(values).figures).map((line) => ({
      ...line,
      series: seriesOf[line.role],
    })),
  };
}
