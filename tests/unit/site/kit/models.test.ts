// The sample Widgets' sums against the figures the Lesson 1 Plan and its
// tickets (#42, #47, #48) state, written out so a reader can check them.

import { describe, expect, test } from "vitest";
import type { StacksPicture } from "@/site/kit/types";
import { amount, pictureOf } from "./helpers";

function totals(picture: StacksPicture) {
  return picture.stacks.map((stack) => stack.total);
}

describe("the cart's balance sheet (W2)", () => {
  test("on day one both sides are 11,000", () => {
    const picture = pictureOf("balance-sheet") as StacksPicture;
    expect(totals(picture)).toEqual([11_000, 11_000]);
    expect(amount(picture, "cart")).toBe(4_000);
    expect(amount(picture, "machine")).toBe(5_000);
    expect(amount(picture, "cash")).toBe(2_000);
    expect(amount(picture, "owes")).toBe(5_000);
    expect(amount(picture, "equity")).toBe(6_000);
  });

  test("a loan of 8,000 makes both sides 14,000 and leaves Left for Maya at 6,000", () => {
    const picture = pictureOf("balance-sheet", {
      loan: 8_000,
    }) as StacksPicture;
    expect(totals(picture)).toEqual([14_000, 14_000]);
    expect(amount(picture, "equity")).toBe(6_000);
  });

  test("Maya's money at 8,000 makes cash 4,000", () => {
    expect(amount(pictureOf("balance-sheet", { own: 8_000 }), "cash")).toBe(
      4_000,
    );
  });

  test("with 4,000 of her money and 5,000 lost, Left for Maya is 1,000 below zero", () => {
    const picture = pictureOf("balance-sheet", {
      own: 4_000,
      lost: 5_000,
    }) as StacksPicture;
    expect(amount(picture, "equity")).toBe(-1_000);
    expect(totals(picture)).toEqual([4_000, 4_000]);
  });

  test("the value lost is never more than the machine", () => {
    const picture = pictureOf("balance-sheet", { loan: 2_000, lost: 5_000 });
    expect(amount(picture, "machine")).toBe(0);
  });
});

describe("who paid for the cart (W1)", () => {
  test("a 3,000 sale pays the bank 3,000 and Maya nothing", () => {
    const picture = pictureOf("sale-split", { price: 3_000 });
    expect(amount(picture, "bank.gets")).toBe(3_000);
    expect(amount(picture, "bank.loss")).toBe(2_000);
    expect(amount(picture, "maya.gets")).toBe(0);
    expect(amount(picture, "maya.result")).toBe(-6_000);
  });

  test("a 20,000 sale with a 5,000 loan pays the bank 5,000 and Maya 15,000", () => {
    const picture = pictureOf("sale-split", { price: 20_000, loan: 5_000 });
    expect(amount(picture, "bank.gets")).toBe(5_000);
    expect(amount(picture, "maya.gets")).toBe(15_000);
  });

  test("the bank's share barely moves while Maya's swings", () => {
    const high = pictureOf("sale-split", { price: 20_000 });
    const low = pictureOf("sale-split", { price: 6_000 });
    expect(amount(high, "bank.gets")).toBe(amount(low, "bank.gets"));
    expect(amount(high, "maya.gets") - amount(low, "maya.gets")).toBe(14_000);
  });
});

describe("the cart's year, line by line (W3)", () => {
  test("the year as in the table ends at a net income of 10,500", () => {
    const picture = pictureOf("year-step-down");
    expect(amount(picture, "gross-profit")).toBe(26_000);
    expect(amount(picture, "operating-profit")).toBe(14_500);
    expect(amount(picture, "interest")).toBe(500);
    expect(amount(picture, "taxable-income")).toBe(14_000);
    expect(amount(picture, "tax")).toBe(3_500);
    expect(amount(picture, "net-income")).toBe(10_500);
  });

  test("at 20% interest net income is 10,125, with gross and operating profit unchanged", () => {
    const picture = pictureOf("year-step-down", { rate: 20 });
    expect(amount(picture, "gross-profit")).toBe(26_000);
    expect(amount(picture, "operating-profit")).toBe(14_500);
    expect(amount(picture, "interest")).toBe(1_000);
    expect(amount(picture, "taxable-income")).toBe(13_500);
    expect(amount(picture, "tax")).toBe(3_375);
    expect(amount(picture, "net-income")).toBe(10_125);
  });

  test("at 12% net income is 10,425", () => {
    expect(
      amount(pictureOf("year-step-down", { rate: 12 }), "net-income"),
    ).toBe(10_425);
  });

  test("below zero there is no tax", () => {
    const picture = pictureOf("year-step-down", {
      sales: 20_000,
      costOfSales: 20_000,
    });
    expect(amount(picture, "taxable-income")).toBeLessThan(0);
    expect(amount(picture, "tax")).toBe(0);
  });
});

describe("first day to last day (W4)", () => {
  test("cash goes from 2,000 to 5,500, and both sides end the year at 15,500", () => {
    const picture = pictureOf("cash-bridge");
    if (picture.kind !== "bridge") throw new Error("not a bridge");
    expect(picture.start.value).toBe(2_000);
    expect(picture.steps.map((step) => step.value)).toEqual([
      12_500, -3_000, -6_000,
    ]);
    expect(picture.end.value).toBe(5_500);
    expect(picture.profit.value).toBe(10_500);
    expect(totals(picture.sheets.before)).toEqual([11_000, 11_000]);
    expect(totals(picture.sheets.after)).toEqual([15_500, 15_500]);
    expect(amount(picture, "year-end.equity")).toBe(11_500);
    expect(amount(picture, "year-end.owes")).toBe(4_000);
  });

  test("with the grinder, the repayment and the payment to Maya at zero, cash rises by 12,500", () => {
    const picture = pictureOf("cash-bridge", {
      grinder: 0,
      repaid: 0,
      paid: 0,
    });
    if (picture.kind !== "bridge") throw new Error("not a bridge");
    expect(picture.end.value - picture.start.value).toBe(12_500);
    expect(totals(picture.sheets.after)).toEqual([21_500, 21_500]);
  });

  test("repaying the loan does not touch profit", () => {
    const picture = pictureOf("cash-bridge", { repaid: 5_000 });
    expect(amount(picture, "net-income")).toBe(10_500);
  });

  test("when cash at the end falls below zero it is overdrawn, and both sides still balance", () => {
    const picture = pictureOf("cash-bridge", {
      sales: 20_000,
      paid: 10_000,
      repaid: 5_000,
    });
    if (picture.kind !== "bridge") throw new Error("not a bridge");
    expect(picture.end.value).toBeLessThan(0);
    expect(picture.end.belowZero).toBe(
      "Overdrawn: the cart would have to borrow",
    );
    const [owns, owesAndLeft] = totals(picture.sheets.after);
    expect(owns).toBe(owesAndLeft);
  });
});

describe("what it cost, or what it might sell for now (W5)", () => {
  test("at what it cost the machine is 4,000 and Left for Maya 11,500", () => {
    const picture = pictureOf("cost-or-estimate", { estimate: 6_000 });
    expect(amount(picture, "machine")).toBe(4_000);
    expect(amount(picture, "equity")).toBe(11_500);
  });

  test("at today's estimate Left for Maya moves with the estimate", () => {
    expect(
      amount(
        pictureOf("cost-or-estimate", { recorded: 1, estimate: 6_000 }),
        "equity",
      ),
    ).toBe(13_500);
    expect(
      amount(
        pictureOf("cost-or-estimate", { recorded: 1, estimate: 1_000 }),
        "equity",
      ),
    ).toBe(8_500);
  });
});

describe("two carts, two machines (W6)", () => {
  test("whatever a buyer would pay, both balance sheets stay at what was paid", () => {
    const settings: Record<string, number>[] = [
      {},
      { top: 10_000, often: 0 },
      { top: 0, often: 10_000 },
    ];
    for (const set of settings) {
      const picture = pictureOf("two-machines", set);
      expect(amount(picture, "top.machine")).toBe(5_000);
      expect(amount(picture, "often.machine")).toBe(5_000);
      expect(amount(picture, "top.equity")).toBe(6_000);
      expect(amount(picture, "often.equity")).toBe(6_000);
    }
  });
});

describe("two carts, two ways of paying (W7)", () => {
  test("net income is 10,875 with no loan and 10,500 with the 5,000 loan; operating profit 14,500 for both", () => {
    const picture = pictureOf("two-ways-of-paying");
    expect(amount(picture, "a.operating-profit")).toBe(14_500);
    expect(amount(picture, "b.operating-profit")).toBe(14_500);
    expect(amount(picture, "a.tax")).toBe(3_625);
    expect(amount(picture, "a.net-income")).toBe(10_875);
    expect(amount(picture, "b.interest")).toBe(500);
    expect(amount(picture, "b.net-income")).toBe(10_500);
  });

  test("moving the loan moves only the lines below operating profit, and only cart B's", () => {
    const before = pictureOf("two-ways-of-paying");
    const after = pictureOf("two-ways-of-paying", { loan: 9_000 });
    const moved = [
      "a.sales",
      "a.operating-profit",
      "a.net-income",
      "b.sales",
      "b.gross-profit",
      "b.operating-profit",
      "b.interest",
      "b.taxable-income",
      "b.tax",
      "b.net-income",
    ].filter((key) => amount(before, key) !== amount(after, key));
    expect(moved).toEqual([
      "b.interest",
      "b.taxable-income",
      "b.tax",
      "b.net-income",
    ]);
  });
});

describe("the Course and a Lesson, to scale", () => {
  test("the five Topics hold 12, 18, 16, 49 and 42 Lessons: 137 in all", () => {
    const picture = pictureOf("course-scale") as StacksPicture;
    expect(picture.stacks.map((stack) => stack.name)).toEqual([
      "Accounting 101",
      "Statistics for Finance",
      "Fundamentals of Finance",
      "Corporate Finance and Valuation",
      "Portfolio Management",
    ]);
    expect(totals(picture)).toEqual([12, 18, 16, 49, 42]);
    expect(picture.sum?.value).toBe(137);
    expect(picture.stacks.map((stack) => stack.note)).toEqual([
      undefined,
      "provisional",
      "provisional",
      "provisional",
      "provisional",
    ]);
  });

  test("Lesson 1 is about 25 minutes over its five ideas, the first on the floor", () => {
    const picture = pictureOf("lesson-minutes") as StacksPicture;
    const [lesson] = picture.stacks;
    expect(lesson.total).toBe(25);
    expect(lesson.amounts.map(({ name, value }) => [name, value])).toEqual([
      ["A company, and who pays for it", 5],
      ["The balance sheet", 6],
      ["The income statement", 6],
      ["The cash flow statement", 6],
      ["The rules behind the numbers", 2],
    ]);
  });
});
