// The nine sample Widgets. Ranges, steps and starts are the Lesson 1 Plan's
// (docs/lesson-plans/accounting-101/01-what-a-company-owns-owes-and-earns.md),
// and a unit test holds them to it. Definitions hold functions, so a page
// names a Widget by its id and never passes a definition as a prop.

import {
  balanceSheet,
  balanceSheetFigures,
} from "./sums/widgets/balance-sheet";
import { cashBridge, cashBridgeFigures } from "./sums/widgets/cash-bridge";
import {
  costOrEstimate,
  costOrEstimateFigures,
} from "./sums/widgets/cost-or-estimate";
import { courseScale } from "./sums/widgets/course-scale";
import { lessonMinutes } from "./sums/widgets/lesson-minutes";
import { saleSplit, saleSplitFigures } from "./sums/widgets/sale-split";
import { twoMachines, twoMachinesFigures } from "./sums/widgets/two-machines";
import {
  twoWaysOfPaying,
  twoWaysOfPayingFigures,
} from "./sums/widgets/two-ways-of-paying";
import {
  yearStepDown,
  yearStepDownFigures,
} from "./sums/widgets/year-step-down";
import type {
  ControlDef,
  Kind,
  Series,
  WidgetDef,
  WidgetDefOf,
  WidgetId,
} from "./types";
import { words } from "./words";

function define<K extends Kind>(def: WidgetDefOf<K>): WidgetDefOf<K> {
  return def;
}

function range(
  key: string,
  said: { label: string; phrase: string },
  planName: string,
  [min, max, step, start]: [number, number, number, number],
  series: Series,
  percent = false,
): ControlDef {
  return {
    key,
    ...said,
    planName,
    min,
    max,
    step,
    start,
    series,
    ...(percent ? { percent } : {}),
  };
}

const balanceSheetDef = define({
  id: "balance-sheet",
  title: words["balance-sheet"].title,
  kind: "stacks",
  unit: "dollars",
  scaleMax: 16_000,
  scaleMin: -1_000,
  aspect: { wide: 1.45 },
  controls: [
    range(
      "loan",
      words["balance-sheet"].controls.loan,
      "Bank loan",
      [0, 8_000, 1_000, 5_000],
      "owes",
    ),
    range(
      "own",
      words["balance-sheet"].controls.own,
      "Maya's own money",
      [4_000, 8_000, 1_000, 6_000],
      "equity",
    ),
    range(
      "lost",
      words["balance-sheet"].controls.lost,
      "Value lost on the machine in a breakdown",
      [0, 5_000, 500, 0],
      "machine",
    ),
  ],
  model: balanceSheet,
  plan: { brief: "W2", figures: balanceSheetFigures },
});

const saleSplitDef = define({
  id: "sale-split",
  title: words["sale-split"].title,
  kind: "split",
  unit: "dollars",
  scaleMax: 20_000,
  scaleMin: 0,
  aspect: { wide: 2 },
  controls: [
    range(
      "loan",
      words["sale-split"].controls.loan,
      "Bank loan",
      [0, 8_000, 1_000, 5_000],
      "owes",
    ),
    range(
      "price",
      words["sale-split"].controls.price,
      "Price the company sells for",
      [0, 20_000, 500, 11_000],
      "cart",
    ),
  ],
  model: saleSplit,
  plan: { brief: "W1", figures: saleSplitFigures },
});

const yearStepDownDef = define({
  id: "year-step-down",
  title: words["year-step-down"].title,
  kind: "step-down",
  unit: "dollars",
  scaleMax: 60_000,
  scaleMin: -16_000,
  aspect: { wide: 1.5 },
  controls: [
    range(
      "sales",
      words["year-step-down"].controls.sales,
      "Sales",
      [20_000, 60_000, 1_000, 40_000],
      "cash",
    ),
    range(
      "costOfSales",
      words["year-step-down"].controls.costOfSales,
      "Cost of the coffee sold",
      [8_000, 20_000, 500, 14_000],
      "cart",
    ),
    range(
      "rent",
      words["year-step-down"].controls.rent,
      "Pitch rent and permit",
      [4_000, 12_000, 500, 8_500],
      "cart",
    ),
    range(
      "rate",
      words["year-step-down"].controls.rate,
      "Interest rate on the loan",
      [0, 20, 1, 10],
      "owes",
      true,
    ),
  ],
  model: yearStepDown,
  plan: {
    brief: "W3",
    figures: (values) => yearStepDownFigures(values).named,
  },
});

const cashBridgeDef = define({
  id: "cash-bridge",
  title: words["cash-bridge"].title,
  kind: "bridge",
  unit: "dollars",
  scaleMax: 36_500,
  scaleMin: -23_000,
  aspect: { wide: 0.8 },
  controls: [
    range(
      "sales",
      words["cash-bridge"].controls.sales,
      "Sales",
      [20_000, 60_000, 1_000, 40_000],
      "cash",
    ),
    range(
      "grinder",
      words["cash-bridge"].controls.grinder,
      "Grinder's price",
      [0, 6_000, 500, 3_000],
      "machine",
    ),
    range(
      "repaid",
      words["cash-bridge"].controls.repaid,
      "Loan repaid",
      [0, 5_000, 500, 1_000],
      "owes",
    ),
    range(
      "paid",
      words["cash-bridge"].controls.paid,
      "Paid to Maya",
      [0, 10_000, 500, 5_000],
      "equity",
    ),
  ],
  model: cashBridge,
  plan: { brief: "W4", figures: cashBridgeFigures },
});

const costOrEstimateDef = define({
  id: "cost-or-estimate",
  title: words["cost-or-estimate"].title,
  kind: "switch",
  unit: "dollars",
  scaleMax: 19_500,
  scaleMin: 0,
  aspect: { wide: 2 },
  controls: [
    {
      key: "recorded",
      ...words["cost-or-estimate"].controls.recorded,
      planName: "Switch",
      min: 0,
      max: 1,
      step: 1,
      start: 0,
      options: words["cost-or-estimate"].options,
      series: "machine",
    },
    range(
      "estimate",
      words["cost-or-estimate"].controls.estimate,
      "Estimate",
      [1_000, 8_000, 500, 4_000],
      "machine",
    ),
  ],
  model: costOrEstimate,
  plan: {
    brief: "W5",
    figures: (values) => costOrEstimateFigures(values).named,
  },
});

// The Plan gives this control no start; both start at what was paid.
const buyerWouldPay = "What a buyer would pay for each machine today";

const twoMachinesDef = define({
  id: "two-machines",
  title: words["two-machines"].title,
  kind: "side-by-side",
  unit: "dollars",
  scaleMax: 11_000,
  scaleMin: 0,
  aspect: { wide: 1.4 },
  controls: [
    range(
      "top",
      words["two-machines"].controls.top,
      buyerWouldPay,
      [0, 10_000, 500, 5_000],
      "machine",
    ),
    range(
      "often",
      words["two-machines"].controls.often,
      buyerWouldPay,
      [0, 10_000, 500, 5_000],
      "machine",
    ),
  ],
  model: twoMachines,
  plan: { brief: "W6", figures: () => twoMachinesFigures() },
});

// The Plan gives the loan no start; cart B is "the year's figures", which
// carry the 5,000 loan.
const twoWaysOfPayingDef = define({
  id: "two-ways-of-paying",
  title: words["two-ways-of-paying"].title,
  kind: "side-by-side",
  unit: "dollars",
  scaleMax: 40_000,
  scaleMin: 0,
  aspect: { wide: 1.1 },
  controls: [
    range(
      "loan",
      words["two-ways-of-paying"].controls.loan,
      "Loan on cart B",
      [0, 10_000, 1_000, 5_000],
      "owes",
    ),
  ],
  model: twoWaysOfPaying,
  plan: {
    brief: "W7",
    figures: (values) => twoWaysOfPayingFigures(values).named,
  },
});

const courseScaleDef = define({
  id: "course-scale",
  title: words["course-scale"].title,
  kind: "stacks",
  unit: "lessons",
  scaleMax: 49,
  scaleMin: 0,
  aspect: { wide: 1.6 },
  controls: [],
  model: courseScale,
});

const lessonMinutesDef = define({
  id: "lesson-minutes",
  title: words["lesson-minutes"].title,
  kind: "stacks",
  unit: "minutes",
  scaleMax: 25,
  scaleMin: 0,
  aspect: { wide: 1.6 },
  controls: [],
  model: lessonMinutes,
});

export const registry: Readonly<Record<WidgetId, WidgetDef>> = {
  "balance-sheet": balanceSheetDef,
  "sale-split": saleSplitDef,
  "year-step-down": yearStepDownDef,
  "cash-bridge": cashBridgeDef,
  "cost-or-estimate": costOrEstimateDef,
  "two-machines": twoMachinesDef,
  "two-ways-of-paying": twoWaysOfPayingDef,
  "course-scale": courseScaleDef,
  "lesson-minutes": lessonMinutesDef,
};

export function widgetDef(id: WidgetId): WidgetDef {
  return registry[id];
}
