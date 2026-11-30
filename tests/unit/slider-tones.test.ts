// A slider shows the colour of what it moves (docs/design-spec.md §4.1): the
// one tone of the blocks bound to its own amount. A slider that moves no block,
// or blocks of more than one tone, has none, and the Widget draws it in ink.

import { expect, test } from "vitest";
import { theCartsBalanceSheet } from "@/ai-services/scripted-widgets";
import { piecesOf, toneMovedBy } from "@/widgets/amounts";

const balanceSheet = [...piecesOf(theCartsBalanceSheet()).values()];

/** What a slider of the balance sheet is bound to, by its label. */
const sliderNamed = (label: string) =>
  balanceSheet.find((piece) => piece.label === label)?.value;

test("a slider bound to one block's amount takes that block's tone", () => {
  expect(toneMovedBy(sliderNamed("Bank loan"), balanceSheet)).toBe("rust");
});

test("a slider that reaches its blocks only through finance rules has no tone", () => {
  // Maya's money moves cash and what is left for her, both worked out by rules.
  expect(
    toneMovedBy(sliderNamed("Maya's own money"), balanceSheet),
  ).toBeUndefined();
});

test("a slider bound to blocks of two tones has no tone", () => {
  const twice = [
    ...balanceSheet,
    {
      id: "again",
      component: "LedgerStacks",
      stacks: [
        {
          label: "Owed",
          blocks: [
            { label: "Loan", amount: { "@path": "/loan" }, tone: "royal" },
          ],
        },
      ],
    },
  ];
  expect(toneMovedBy(sliderNamed("Bank loan"), twice)).toBeUndefined();
});

test("an amount inside a claim takes the claim's tone", () => {
  const split = [
    {
      id: "split",
      component: "PaymentSplit",
      claims: [
        {
          label: "The bank",
          putIn: { label: "Bank loan", amount: { "@path": "/loan" } },
          tone: "rust",
        },
      ],
    },
  ];
  expect(toneMovedBy({ "@path": "/loan" }, split)).toBe("rust");
});
