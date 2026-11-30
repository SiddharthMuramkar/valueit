// Plain rows for the Bars part, built from the pictures the kinds share.

import { formatAmount } from "../sums/format";
import type {
  Amount,
  StacksPicture,
  StepDownPicture,
  StepLine,
} from "../types";
import { words } from "../words";
import type { BarGroup, BarRow } from "./Bars";

/** An amount as a plain bar from zero; below zero, an outline that says so. */
export function amountRow(amount: Amount): BarRow {
  return {
    key: amount.key,
    name: amount.name,
    value: amount.value,
    series: amount.series,
    ...(amount.value < 0
      ? { hollow: true, mark: amount.belowZero ?? words.belowZero }
      : {}),
  };
}

/** Each stack of a balance sheet: its blocks from the floor up, then its total. */
export function sheetGroups(picture: StacksPicture): BarGroup[] {
  return picture.stacks.map((stack) => ({
    key: stack.key,
    name: picture.date ? `${picture.date}: ${stack.name}` : stack.name,
    rows: [
      ...stack.amounts.map(amountRow),
      {
        key: `${stack.key}.total`,
        name: words.total,
        value: stack.total,
        series: "cart",
        strong: true,
        noBar: true,
      },
    ],
  }));
}

/**
 * A step-down as a cascade: each cost a step down from what was left, each
 * profit figure a bar from zero. When something has changed, a profit figure
 * that did not is marked "unchanged".
 */
export function cascadeRows(
  picture: StepDownPicture,
  changed: ReadonlySet<string>,
): BarRow[] {
  let left = 0;
  return picture.lines.map((line: StepLine): BarRow => {
    const note = line.note ? { note: line.note } : {};
    if (line.role === "cost") {
      const row: BarRow = {
        key: line.key,
        name: line.name,
        value: -line.value,
        from: left,
        series: line.series,
        text: formatAmount(-line.value),
      };
      left -= line.value;
      return row;
    }
    left = line.value;
    const row = amountRow(line);
    const unchanged =
      line.role === "result" && changed.size > 0 && !changed.has(line.key);
    const marks = [row.mark, unchanged ? words.unchanged : undefined].filter(
      Boolean,
    );
    return {
      ...row,
      ...note,
      strong: line.role === "result",
      ...(marks.length > 0 ? { mark: marks.join(", ") } : {}),
    };
  });
}
