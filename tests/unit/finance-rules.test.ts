import { describe, expect, test } from "vitest";
import { runFinanceRule } from "@/widgets/finance-rules";

describe("subtract", () => {
  test("takes the cost of the coffee sold from the year's sales", () => {
    expect(runFinanceRule("subtract", [40_000, 14_000])).toBe(26_000);
  });
});

describe("subtract, below zero", () => {
  test("leaves Maya 1,000 below zero when the cart owns 4,000 and owes 5,000", () => {
    expect(runFinanceRule("subtract", [4_000, 5_000])).toBe(-1_000);
  });
});

describe("add", () => {
  test("totals what the cart owns on day one", () => {
    expect(runFinanceRule("add", [4_000, 5_000, 2_000])).toBe(11_000);
  });

  test("adds a zero without changing the total", () => {
    expect(runFinanceRule("add", [10_500, 0])).toBe(10_500);
  });
});

describe("smaller, for who is paid first", () => {
  test("pays the bank its whole 5,000 loan from a 20,000 sale", () => {
    expect(runFinanceRule("smaller", [20_000, 5_000])).toBe(5_000);
  });

  test("pays the bank only the 3,000 a sale brings against a 5,000 loan", () => {
    expect(runFinanceRule("smaller", [3_000, 5_000])).toBe(3_000);
  });

  test("pays the bank nothing when the company sells for nothing", () => {
    expect(runFinanceRule("smaller", [0, 5_000])).toBe(0);
  });
});

describe("percentage", () => {
  test("charges 500 of interest on a 5,000 loan at 10%", () => {
    expect(runFinanceRule("percentage", [5_000, 10])).toBe(500);
  });

  test("charges 600 at 12%", () => {
    expect(runFinanceRule("percentage", [5_000, 12])).toBe(600);
  });

  test("charges 1,000 at 20%, the top of the interest slider", () => {
    expect(runFinanceRule("percentage", [5_000, 20])).toBe(1_000);
  });

  test("charges nothing at 0%", () => {
    expect(runFinanceRule("percentage", [5_000, 0])).toBe(0);
  });
});

describe("tax, stopping at zero", () => {
  test("takes 3,500 at 25% of a 14,000 taxable income", () => {
    expect(runFinanceRule("tax", [14_000, 25])).toBe(3_500);
  });

  test("takes 3,375 when doubled interest leaves 13,500", () => {
    expect(runFinanceRule("tax", [13_500, 25])).toBe(3_375);
  });

  test("takes nothing from a taxable income of zero", () => {
    expect(runFinanceRule("tax", [0, 25])).toBe(0);
  });

  test("takes nothing, and pays nothing back, when taxable income is below zero", () => {
    expect(runFinanceRule("tax", [-2_000, 25])).toBe(0);
  });
});

describe("presentValue of one payment", () => {
  test("values 1,210 in two years at 1,000 today at 10%", () => {
    expect(runFinanceRule("presentValue", [1_210, 2, 10])).toBeCloseTo(
      1_000,
      2,
    );
  });

  test("values it at 840.28 at 20%", () => {
    expect(runFinanceRule("presentValue", [1_210, 2, 20])).toBeCloseTo(
      840.28,
      2,
    );
  });

  test("values it at 1,097.51 at 5%", () => {
    expect(runFinanceRule("presentValue", [1_210, 2, 5])).toBeCloseTo(
      1_097.51,
      2,
    );
  });

  test("values a payment due today at its face amount", () => {
    expect(runFinanceRule("presentValue", [1_210, 0, 10])).toBe(1_210);
  });
});

describe("presentValueOfPayments, a run paid at each year's end", () => {
  test("values 100 a year for two years at 173.55 at 10%", () => {
    expect(
      runFinanceRule("presentValueOfPayments", [100, 100, 10]),
    ).toBeCloseTo(173.55, 2);
  });

  test("values nothing in year one and 1,210 in year two at 1,000 at 10%", () => {
    expect(
      runFinanceRule("presentValueOfPayments", [0, 1_210, 10]),
    ).toBeCloseTo(1_000, 2);
  });

  test("values a run at 0% at its plain total", () => {
    expect(runFinanceRule("presentValueOfPayments", [100, 100, 100, 0])).toBe(
      300,
    );
  });
});

describe("a rule refuses what it cannot work out", () => {
  test("there is no rule by a name it was not given", () => {
    expect(() => runFinanceRule("minus", [40_000, 14_000])).toThrow(
      'There is no finance rule called "minus"',
    );
  });

  test("subtract needs something to take away", () => {
    expect(() => runFinanceRule("subtract", [40_000])).toThrow(
      "subtract takes 2 or more amounts, not 1",
    );
  });

  test("smaller compares exactly two amounts", () => {
    expect(() => runFinanceRule("smaller", [1, 2, 3])).toThrow(
      "smaller takes 2 amounts, not 3",
    );
  });

  test("an input that is not a figure is refused", () => {
    expect(() => runFinanceRule("add", [10_500, Number.NaN])).toThrow(
      "add was given something that is not a figure",
    );
  });

  test("a payment cannot be due before today", () => {
    expect(() => runFinanceRule("presentValue", [1_210, -1, 10])).toThrow(
      "presentValue needs the years to be zero or more",
    );
  });
});
