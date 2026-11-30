// The seven samples on /widgets, in direction.md's order: which Widget, the
// one amount it lets the visitor move, where it rests, and the result
// sentence worked out from the Widget's own figures.

import { widgetsPage } from "@/site/content/widgets";
import { balanceSheetFigures } from "@/site/kit/sums/widgets/balance-sheet";
import { cashBridgeFigures } from "@/site/kit/sums/widgets/cash-bridge";
import { costOrEstimateFigures } from "@/site/kit/sums/widgets/cost-or-estimate";
import { saleSplitFigures } from "@/site/kit/sums/widgets/sale-split";
import { yearStepDownFigures } from "@/site/kit/sums/widgets/year-step-down";
import type { Values, WidgetId } from "@/site/kit/types";
import { amount, signed } from "./figures";

/** A result template and the figures that fill it. */
export type Result = {
  template: string;
  figures: Readonly<Record<string, string>>;
  /** The figures the visitor set, shown at 640 once they have moved one. */
  strong?: readonly string[];
};

export type SampleKey = Exclude<keyof typeof widgetsPage, StringKeys>;

type StringKeys =
  | "h1"
  | "lead"
  | "runsHere"
  | "anchorsName"
  | "sampleLabel"
  | "reset";

export type Sample = {
  key: SampleKey;
  /** The anchor a link can point at. */
  anchor: string;
  widget: WidgetId;
  /** The controls on show; the first switch or range is the movable amount. */
  controls: readonly string[];
  start: Readonly<Record<string, number>>;
  result: (values: Values) => Result;
};

const w = widgetsPage;

export const samples: readonly Sample[] = [
  {
    key: "costOrEstimate",
    anchor: "cost-or-estimate",
    widget: "cost-or-estimate",
    controls: ["recorded", "estimate"],
    start: { recorded: 1, estimate: 6_000 },
    result: (values): Result => {
      if (values.recorded !== 1) {
        return { template: w.costOrEstimate.resultCost, figures: {} };
      }
      return {
        template: w.costOrEstimate.result,
        figures: {
          estimate: amount(values.estimate),
          left: amount(costOrEstimateFigures(values).left),
        },
        strong: ["estimate"],
      };
    },
  },
  {
    key: "balanceSheet",
    anchor: "balance-sheet",
    widget: "balance-sheet",
    controls: ["own"],
    start: { own: 8_000 },
    result: (values): Result => {
      const f = balanceSheetFigures(values);
      if (values.own === 8_000) {
        return {
          template: w.balanceSheet.resultRest,
          figures: {
            own: amount(values.own),
            cash: amount(f.Cash),
            left: amount(f["Left for Maya"]),
            total: amount(f.Owns),
          },
        };
      }
      return {
        template: w.balanceSheet.resultOwn,
        figures: { change: signed(values.own - 8_000) },
        strong: ["change"],
      };
    },
  },
  {
    key: "saleSplit",
    anchor: "sale-split",
    widget: "sale-split",
    controls: ["price"],
    start: { price: 20_000 },
    result: (values): Result => {
      const f = saleSplitFigures(values);
      const price = amount(values.price);
      if (f["Maya gets"] === 0) {
        return {
          template: w.saleSplit.resultNothing,
          figures: {
            price,
            bank: amount(f["Bank gets"]),
            owed: amount(f["Bank loan"]),
          },
          strong: ["price"],
        };
      }
      return {
        template: w.saleSplit.result,
        figures: {
          price,
          bank: amount(f["Bank gets"]),
          maya: amount(f["Maya gets"]),
          gain: signed(f["Maya's gain or loss"]),
        },
        strong: ["price"],
      };
    },
  },
  {
    key: "twoMachines",
    anchor: "two-machines",
    widget: "two-machines",
    controls: ["often"],
    start: { often: 1_500, top: 8_000 },
    result: (values): Result => ({
      template: w.twoMachines.result,
      figures: {
        case: w.twoMachines.caseB,
        price: amount(values.often),
      },
      strong: ["price"],
    }),
  },
  {
    key: "yearStepDown",
    anchor: "year-step-down",
    widget: "year-step-down",
    controls: ["rent"],
    start: { rent: 8_500 },
    result: (values): Result => {
      const f = yearStepDownFigures(values).named;
      return {
        template: w.yearStepDown.result,
        figures: {
          rent: amount(f["Pitch rent and permit"]),
          operating: amount(f["Operating profit"]),
          net: amount(f["Net income"]),
        },
        strong: ["rent"],
      };
    },
  },
  {
    key: "cashBridge",
    anchor: "cash-bridge",
    widget: "cash-bridge",
    controls: ["sales"],
    start: { sales: 40_000 },
    result: (values): Result => {
      const f = cashBridgeFigures(values);
      const net = f["Net income"];
      const change = f["Change in cash"];
      const figures = {
        net: amount(net),
        loss: amount(-net),
        cashRise: amount(change),
        cashFall: amount(-change),
        cashEnd: amount(f["Cash at the end"]),
      };
      const template =
        net < 0
          ? w.cashBridge.resultLoss
          : change < 0
            ? w.cashBridge.resultFell
            : w.cashBridge.result;
      return { template, figures, strong: ["net", "loss"] };
    },
  },
];

/** The seventh sample: the balance sheet on day one, lit from its words. */
export const linkedSample = {
  key: "linked",
  anchor: "linked-highlighting",
  widget: "balance-sheet",
  controls: ["loan"],
  start: {},
} as const satisfies Omit<Sample, "result">;

/** Every sample in page order, for the anchor links. */
export const sampleOrder = [
  ...samples.map(({ key, anchor }) => ({ key, anchor })),
  { key: linkedSample.key, anchor: linkedSample.anchor },
] as const;
