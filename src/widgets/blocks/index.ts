// The registry of Building blocks that live in a folder of their own. The set
// the server reads replies against, the model's instructions, the views'
// catalog, the Widget pane's rows, the reply check and the gallery all read
// this list. The older blocks are still described in `building-blocks.ts` and
// drawn in `building-block-views.tsx`.
//
// Adding a block takes exactly this, and no other shared file changes:
//
// 1. A folder, `<kebab-name>/`, in the shape of `figure-table/`:
//    - `api.ts`: its `BlockApi`, with its schema; its `usage`, what it is,
//      when to use it and how words point at each amount it shows, with an
//      example; its `rows` and `rowsNote`; and a `check` for what the schema
//      cannot say.
//    - `view.tsx`: how it is drawn. Each amount it shows calls
//      `useLinkedAmount` with the label its `usage` tells the model to point
//      at.
//    - `sample.ts`: a Widget that uses it, which the stand-in build draws at
//      `/blocks#<kebab-name>`.
// 2. Below, its three imports and one entry in `registeredBlocks`, each on a
//    line of its own, the entry in alphabetical order of the block's name.
// 3. Its own tests, `tests/unit/<kebab-name>.test.ts` and
//    `tests/e2e/blocks/<kebab-name>.spec.ts`. What holds for every block is
//    already checked for each registered one: the registry test, the size of
//    the text each turn is sent, and the gallery's every-block test.
//
// A block goes under the set's newest name, `statistics-and-fundamentals`,
// until that name has reached Production; after, a block adds a new name to
// `buildingBlockSetNames`.
//
// A block's folder imports from `../shared-schema`, `../shared-view` and
// `../../linked-highlighting`, never at runtime from `building-blocks.ts`,
// which reads this list as it loads.

import type { ReactComponentImplementation } from "@a2ui/react";
import { BellCurveApi } from "./bell-curve/api";
import { bellCurveSample } from "./bell-curve/sample";
import { BellCurveView } from "./bell-curve/view";
import { FigureTableApi } from "./figure-table/api";
import { figureTableSample } from "./figure-table/sample";
import { FigureTableView } from "./figure-table/view";
import { HistogramApi } from "./histogram/api";
import { histogramSample } from "./histogram/sample";
import { HistogramView } from "./histogram/view";
import { LabelledBarsApi } from "./labelled-bars/api";
import { labelledBarsSample } from "./labelled-bars/sample";
import { LabelledBarsView } from "./labelled-bars/view";
import { LineChartApi } from "./line-chart/api";
import { lineChartSample } from "./line-chart/sample";
import { LineChartView } from "./line-chart/view";
import { OutcomeTreeApi } from "./outcome-tree/api";
import { outcomeTreeSample } from "./outcome-tree/sample";
import { OutcomeTreeView } from "./outcome-tree/view";
import { PaymentTimelineApi } from "./payment-timeline/api";
import { paymentTimelineSample } from "./payment-timeline/sample";
import { PaymentTimelineView } from "./payment-timeline/view";
import { ScatterPlotApi } from "./scatter-plot/api";
import { scatterPlotSample } from "./scatter-plot/sample";
import { ScatterPlotView } from "./scatter-plot/view";
import type { BlockApi, BlockSample } from "./shared-schema";

export type RegisteredBlock = {
  api: BlockApi;
  view: ReactComponentImplementation;
  sample: BlockSample;
};

/**
 * Every block in a folder of its own, in alphabetical order of their names,
 * which is the order the model is told of them.
 */
export const registeredBlocks: RegisteredBlock[] = [
  { api: BellCurveApi, view: BellCurveView, sample: bellCurveSample },
  { api: FigureTableApi, view: FigureTableView, sample: figureTableSample },
  { api: HistogramApi, view: HistogramView, sample: histogramSample },
  { api: LabelledBarsApi, view: LabelledBarsView, sample: labelledBarsSample },
  { api: LineChartApi, view: LineChartView, sample: lineChartSample },
  { api: OutcomeTreeApi, view: OutcomeTreeView, sample: outcomeTreeSample },
  {
    api: PaymentTimelineApi,
    view: PaymentTimelineView,
    sample: paymentTimelineSample,
  },
  { api: ScatterPlotApi, view: ScatterPlotView, sample: scatterPlotSample },
];
