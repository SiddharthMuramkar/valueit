import { describe, expect, test } from "vitest";
import { financeRules, runFinanceRule } from "@/widgets/finance-rules";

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

describe("multiply, for a beta times a premium", () => {
  test("multiplies a 1.25 beta by a 5.76% premium to 7.2", () => {
    expect(runFinanceRule("multiply", [1.25, 5.76])).toBeCloseTo(7.2, 10);
  });

  test("multiplies 2, 3 and 4 to 24", () => {
    expect(runFinanceRule("multiply", [2, 3, 4])).toBe(24);
  });

  test("multiplies −3 by 4 to −12", () => {
    expect(runFinanceRule("multiply", [-3, 4])).toBe(-12);
  });

  test("multiplies by zero to zero", () => {
    expect(runFinanceRule("multiply", [5, 0])).toBe(0);
  });
});

describe("divide", () => {
  test("divides a 1.18 beta by a 0.5 correlation to a total beta of 2.36", () => {
    expect(runFinanceRule("divide", [1.18, 0.5])).toBe(2.36);
  });

  test("spreads 4,397 of leased assets over 7 years at 628.14 a year", () => {
    expect(runFinanceRule("divide", [4_397, 7])).toBeCloseTo(628.14, 2);
  });

  test("covers 434.196 of interest 23.10 times from 10,032 of operating income", () => {
    expect(runFinanceRule("divide", [10_032, 434.196])).toBeCloseTo(23.1, 2);
  });

  test("divides zero by an amount to zero", () => {
    expect(runFinanceRule("divide", [0, 7])).toBe(0);
  });
});

describe("larger, for nothing below zero", () => {
  test("keeps −100 from going below zero", () => {
    expect(runFinanceRule("larger", [-100, 0])).toBe(0);
  });

  test("keeps 100 as it is", () => {
    expect(runFinanceRule("larger", [100, 0])).toBe(100);
  });

  test("gives 3 when both amounts are 3", () => {
    expect(runFinanceRule("larger", [3, 3])).toBe(3);
  });
});

describe("share, one amount as a percent of another", () => {
  test("puts 21.30 of debt at 27.06% of 78.70 of equity", () => {
    expect(runFinanceRule("share", [21.3, 78.7])).toBeCloseTo(27.06, 2);
  });

  test("puts 121,878 of equity at 88.42% of 137,839 of capital", () => {
    expect(runFinanceRule("share", [121_878, 137_839])).toBeCloseTo(88.42, 2);
  });

  test("puts 4% growth at 40.32% of a 9.92% return on capital", () => {
    expect(runFinanceRule("share", [4, 9.92])).toBeCloseTo(40.32, 2);
  });

  test("divides a 1.0668 beta by 97.04% to 1.0993", () => {
    expect(runFinanceRule("share", [1.0668, 97.04])).toBeCloseTo(1.0993, 4);
  });

  test("puts 40 at 66.67% of 60, dividing before it multiplies by 100", () => {
    expect(runFinanceRule("share", [40, 60])).toBe(66.66666666666666);
  });

  test("puts an amount below zero at a percent below zero", () => {
    expect(runFinanceRule("share", [-25, 50])).toBe(-50);
  });
});

describe("mean, the plain average", () => {
  test("averages 3,130 and 1,970 to 2,550", () => {
    expect(runFinanceRule("mean", [3_130, 1_970])).toBe(2_550);
  });

  test("averages 1, 2, 3 and 4 to 2.5", () => {
    expect(runFinanceRule("mean", [1, 2, 3, 4])).toBe(2.5);
  });

  test("averages −2 and 2 to zero", () => {
    expect(runFinanceRule("mean", [-2, 2])).toBe(0);
  });
});

describe("weightedAverage, each amount then its weight", () => {
  test("weights an 8.52% cost of equity and a 2.40% cost of debt by market value to a 7.81% cost of capital", () => {
    expect(
      runFinanceRule("weightedAverage", [8.52, 121_878, 2.4, 15_961]),
    ).toBeCloseTo(7.81, 2);
  });

  test("weights 14.50% by 100 and 4.50% by 14.33 to 13.25%", () => {
    expect(
      runFinanceRule("weightedAverage", [14.5, 100, 4.5, 14.33]),
    ).toBeCloseTo(13.25, 2);
  });

  test("weights a car maker's 14.49% and 6.50% by 70.72% and 29.28% to a 12.15% cost of capital", () => {
    expect(
      runFinanceRule("weightedAverage", [14.49, 70.72, 6.5, 29.28]),
    ).toBeCloseTo(12.15, 2);
  });

  test("leaves out an amount whose weight is zero", () => {
    expect(runFinanceRule("weightedAverage", [10, 0, 4, 3])).toBe(4);
  });
});

describe("squareRoot, for a correlation or a standard deviation", () => {
  test("turns an R squared of 0.26 into a correlation of 0.5099", () => {
    expect(runFinanceRule("squareRoot", [0.26])).toBeCloseTo(0.5099, 4);
  });

  test("turns a variance of 0.224 into a standard deviation of 0.4733", () => {
    expect(runFinanceRule("squareRoot", [0.224])).toBeCloseTo(0.4733, 4);
  });

  test("gives 10 for 100", () => {
    expect(runFinanceRule("squareRoot", [100])).toBe(10);
  });

  test("gives zero for zero", () => {
    expect(runFinanceRule("squareRoot", [0])).toBe(0);
  });
});

describe("afterTax, what is left after tax", () => {
  test("leaves 2.43% of a bookshop's 4.05% cost of debt at a 40% tax rate", () => {
    expect(runFinanceRule("afterTax", [4.05, 40])).toBeCloseTo(2.43, 2);
  });

  test("leaves 2.40% of a 3.75% cost of debt at 36.1%", () => {
    expect(runFinanceRule("afterTax", [3.75, 36.1])).toBeCloseTo(2.4, 2);
  });

  test("leaves 6,410 of 10,032 of operating income at 36.1%", () => {
    expect(runFinanceRule("afterTax", [10_032, 36.1])).toBeCloseTo(6_410, 0);
  });

  test("leaves a loss of 100 a loss of 75 at 25%, tax given back", () => {
    expect(runFinanceRule("afterTax", [-100, 25])).toBe(-75);
  });
});

describe("futureValue, what an amount grows to", () => {
  test("grows 1,000 to 1,210 in two years at 10%", () => {
    expect(runFinanceRule("futureValue", [1_000, 2, 10])).toBeCloseTo(1_210, 8);
  });

  test("leaves a 23.34% chance of a casino company surviving ten years at a 13.54% yearly chance of default", () => {
    expect(runFinanceRule("futureValue", [100, 10, -13.54])).toBeCloseTo(
      23.34,
      2,
    );
  });

  test("compounds 2.56% a month for 12 months to 135.44, a yearly alpha of 35.44%", () => {
    expect(runFinanceRule("futureValue", [100, 12, 2.56])).toBeCloseTo(
      135.44,
      2,
    );
  });

  test("leaves an amount as it is over zero years", () => {
    expect(runFinanceRule("futureValue", [1_000, 0, 10])).toBe(1_000);
  });
});

describe("growthRate, the yearly compound growth", () => {
  test("finds 12.77% a year from 24.06 to 80 over ten years, the rate on distressed debt", () => {
    expect(runFinanceRule("growthRate", [24.06, 80, 10])).toBeCloseTo(12.77, 2);
  });

  test("finds 10% a year from 1,000 to 1,210 over two years", () => {
    expect(runFinanceRule("growthRate", [1_000, 1_210, 2])).toBeCloseTo(10, 8);
  });

  test("finds −100% when the amount falls to nothing", () => {
    expect(runFinanceRule("growthRate", [100, 0, 3])).toBe(-100);
  });
});

describe("presentValueOfGrowingPayments, a run growing each year", () => {
  test("values a film company's debt at 13,028: 349 of interest a year and 14,288 repaid, over 7.92 years at 3.75%", () => {
    const interest = runFinanceRule(
      "presentValueOfGrowingPayments",
      [349, 7.92, 0, 3.75],
    );
    const repaid = runFinanceRule("presentValue", [14_288, 7.92, 3.75]);

    expect(interest).toBeCloseTo(2_353.73, 2);
    expect(repaid).toBeCloseTo(10_674.45, 2);
    expect(runFinanceRule("add", [interest, repaid])).toBeCloseTo(13_028, 0);
  });

  test("values 100 a year for five years at 379.08 at 10%", () => {
    expect(
      runFinanceRule("presentValueOfGrowingPayments", [100, 5, 0, 10]),
    ).toBeCloseTo(379.08, 2);
  });

  test("values 100 growing 5% a year for five years at 415.06 at 10%", () => {
    expect(
      runFinanceRule("presentValueOfGrowingPayments", [100, 5, 5, 10]),
    ).toBeCloseTo(415.06, 2);
  });

  test("values 100 growing 10% a year for five years at 454.55 at 10%, five times 100 a year off", () => {
    expect(
      runFinanceRule("presentValueOfGrowingPayments", [100, 5, 10, 10]),
    ).toBeCloseTo(454.55, 2);
  });

  test("values a rate a hair above the growth rate at 454.55 too", () => {
    expect(
      runFinanceRule(
        "presentValueOfGrowingPayments",
        [100, 5, 10, 10.000000000001],
      ),
    ).toBeCloseTo(454.55, 2);
  });

  test("values no years of payments at nothing", () => {
    expect(
      runFinanceRule("presentValueOfGrowingPayments", [100, 0, 0, 10]),
    ).toBe(0);
  });

  test("values 100 a year for five years at 0% at its plain total of 500", () => {
    expect(
      runFinanceRule("presentValueOfGrowingPayments", [100, 5, 0, 0]),
    ).toBe(500);
  });

  test("keeps its digits over 10,000 years with the rate a hair above the growth rate: 100 growing 10% at 10.0001% is 904,970.76", () => {
    expect(
      runFinanceRule(
        "presentValueOfGrowingPayments",
        [100, 10_000, 10, 10.0001],
      ),
    ).toBeCloseTo(904_970.76, 2);
  });
});

describe("presentValueForever, payments growing forever", () => {
  test("values 100 a year forever at 1,000 at 10%", () => {
    expect(runFinanceRule("presentValueForever", [100, 0, 10])).toBe(1_000);
  });

  test("values 450 next year growing 3% at 8,000 at 8.625%", () => {
    expect(runFinanceRule("presentValueForever", [450, 3, 8.625])).toBeCloseTo(
      8_000,
      8,
    );
  });

  test("values 100 next year shrinking 2% a year at 1,000 at 8%", () => {
    expect(runFinanceRule("presentValueForever", [100, -2, 8])).toBeCloseTo(
      1_000,
      8,
    );
  });

  test("values 365 next year growing 4% at 6,165.54 at 9.92%", () => {
    expect(runFinanceRule("presentValueForever", [365, 4, 9.92])).toBeCloseTo(
      6_165.54,
      2,
    );
  });

  test("values 100 next year shrinking 5% a year at 5,000 at a −3% rate", () => {
    expect(runFinanceRule("presentValueForever", [100, -5, -3])).toBeCloseTo(
      5_000,
      8,
    );
  });
});

describe("yearlyPayment, the level payment a present value buys", () => {
  test("pays 263.80 a year for five years on 1,000 at 10%", () => {
    expect(runFinanceRule("yearlyPayment", [1_000, 5, 10])).toBeCloseTo(
      263.8,
      2,
    );
  });

  test("pays 3,741.10 a year for three years on 10,000 at 6%", () => {
    expect(runFinanceRule("yearlyPayment", [10_000, 3, 6])).toBeCloseTo(
      3_741.1,
      2,
    );
  });

  test("pays 200 a year for five years on 1,000 at 0%", () => {
    expect(runFinanceRule("yearlyPayment", [1_000, 5, 0])).toBe(200);
  });

  test("repays 1,000 at 10% with 1,100 at the end of one year", () => {
    expect(runFinanceRule("yearlyPayment", [1_000, 1, 10])).toBeCloseTo(
      1_100,
      8,
    );
  });
});

describe("internalRateOfReturn, the rate at which cash flows are worth nothing", () => {
  test("finds 10% for 100 out today and 110 back in a year", () => {
    expect(runFinanceRule("internalRateOfReturn", [-100, 110])).toBeCloseTo(
      10,
      8,
    );
  });

  test("finds 8.8963% for 1,000 out and 300, 400 and 500 back", () => {
    expect(
      runFinanceRule("internalRateOfReturn", [-1_000, 300, 400, 500]),
    ).toBeCloseTo(8.8963, 4);
  });

  test("finds a casino company's bond yield of 19.132% from its price of 529", () => {
    expect(
      runFinanceRule(
        "internalRateOfReturn",
        [-529, 63.75, 63.75, 63.75, 63.75, 63.75, 63.75, 1_063.75],
      ),
    ).toBeCloseTo(19.132, 3);
  });

  test("finds 10% for 100 out, nothing in year one and 121 in year two", () => {
    expect(runFinanceRule("internalRateOfReturn", [-100, 0, 121])).toBeCloseTo(
      10,
      8,
    );
  });

  test("finds 10% for 100 borrowed today and 110 repaid in a year", () => {
    expect(runFinanceRule("internalRateOfReturn", [100, -110])).toBeCloseTo(
      10,
      8,
    );
  });

  test("finds 7.9957% for a 99-year concession: 1,000 out, 80 a year, and nothing in its last year", () => {
    const concession = [-1_000, ...Array(98).fill(80), 0];

    expect(runFinanceRule("internalRateOfReturn", concession)).toBeCloseTo(
      7.9957,
      4,
    );
  });

  test("finds 3.6298% for 1 out each year for 80 years, then 100 back each year for five", () => {
    const lateReturns = [...Array(80).fill(-1), ...Array(5).fill(100)];

    expect(runFinanceRule("internalRateOfReturn", lateReturns)).toBeCloseTo(
      3.6298,
      4,
    );
  });
});

describe("payback, the years until the outlay is earned back", () => {
  const themePark = [
    -2_000, -1_000, -859, -267, 340, 466, 516, 555, 615, 681, 715, 729,
  ];

  test("pays back a film company's theme park in 10.33 years", () => {
    expect(runFinanceRule("payback", themePark)).toBeCloseTo(10.33, 2);
  });

  test("pays it back in 16.80 years once each year to 17 is discounted at 8.46%", () => {
    const discounted = [...themePark, 743, 758, 773, 789, 805, 821].map(
      (cashFlow, year) =>
        runFinanceRule("presentValue", [cashFlow, year, 8.46]),
    );

    expect(runFinanceRule("payback", discounted)).toBeCloseTo(16.8, 2);
  });

  test("pays back 1,000 in 2.6 years from 300, 400 and 500", () => {
    expect(runFinanceRule("payback", [-1_000, 300, 400, 500])).toBe(2.6);
  });

  test("pays back 1,000 in exactly two years from 500 and 500", () => {
    expect(runFinanceRule("payback", [-1_000, 500, 500])).toBe(2);
  });
});

describe("impliedReturn, the return a price implies", () => {
  test("finds an 8.04% return on a stock index at 1,756.54, a premium of 5.49% over a 2.55% riskfree rate", () => {
    const expected = runFinanceRule(
      "impliedReturn",
      [1_756.54, 86.96, 91.82, 96.95, 102.38, 108.1, 2.55],
    );

    expect(expected).toBeCloseTo(8.04, 2);
    expect(runFinanceRule("subtract", [expected, 2.55])).toBeCloseTo(5.49, 2);
  });

  test("finds 8% for a price of 100, 5 next year and 3% growth after", () => {
    expect(runFinanceRule("impliedReturn", [100, 5, 3])).toBeCloseTo(8, 8);
  });

  test("finds 10% for a price of 100, then 5 and 5.25, then 5% growth", () => {
    expect(runFinanceRule("impliedReturn", [100, 5, 5.25, 5])).toBeCloseTo(
      10,
      8,
    );
  });

  test("finds 10% for a level 5 a year forever at a price of 50", () => {
    expect(runFinanceRule("impliedReturn", [50, 5, 0])).toBeCloseTo(10, 8);
  });

  test("finds a return a hair above 3% growth for a price of a trillion on a payment of 1", () => {
    expect(runFinanceRule("impliedReturn", [1e12, 1, 3])).toBeCloseTo(3, 8);
  });

  test("finds −2.2440% for a price of 100 on 1 next year, nothing for 200 years, then 1 shrinking 99% a year", () => {
    const payments = [1, ...Array(200).fill(0), 1];

    expect(
      runFinanceRule("impliedReturn", [100, ...payments, -99]),
    ).toBeCloseTo(-2.244, 4);
  });
});

describe("expectedReturn, the riskfree rate plus each beta times its premium", () => {
  test("gives a film company 9.95% from a 2.75% riskfree rate, a 1.25 beta and a 5.76% premium", () => {
    expect(runFinanceRule("expectedReturn", [2.75, 1.25, 5.76])).toBeCloseTo(
      9.95,
      2,
    );
  });

  test("gives a bookshop 7.46% from a 0.8558 beta and a 5.5% premium", () => {
    expect(runFinanceRule("expectedReturn", [2.75, 0.8558, 5.5])).toBeCloseTo(
      7.46,
      2,
    );
  });

  test("gives a film company 8.45% at 10% debt, from a 0.9895 beta", () => {
    expect(runFinanceRule("expectedReturn", [2.75, 0.9895, 5.76])).toBeCloseTo(
      8.45,
      2,
    );
  });

  test("adds two betas and their premiums to 11.5% from a 4% riskfree rate", () => {
    expect(runFinanceRule("expectedReturn", [4, 1.2, 5, 0.5, 3])).toBeCloseTo(
      11.5,
      10,
    );
  });

  test("gives the riskfree rate for a beta of zero", () => {
    expect(runFinanceRule("expectedReturn", [4, 0, 5])).toBe(4);
  });
});

describe("betaWithDebt, a beta with the company's own debt", () => {
  test("levers a car maker's 0.8601 to 1.1007 at a 32.45% tax rate and a 41.41% debt to equity ratio", () => {
    expect(runFinanceRule("betaWithDebt", [0.8601, 32.45, 41.41])).toBeCloseTo(
      1.1007,
      4,
    );
  });

  test("levers a bookshop's 0.7584 to 0.8558 at 40% and 21.41%", () => {
    expect(runFinanceRule("betaWithDebt", [0.7584, 40, 21.41])).toBeCloseTo(
      0.8558,
      4,
    );
  });

  test("levers a film company's 0.9239 to 0.9895 at 36.1% and 11.11%", () => {
    expect(runFinanceRule("betaWithDebt", [0.9239, 36.1, 11.11])).toBeCloseTo(
      0.9895,
      4,
    );
  });

  test("levers a total beta of 2.36 to 2.56 at 40% and 14.33%", () => {
    expect(runFinanceRule("betaWithDebt", [2.36, 40, 14.33])).toBeCloseTo(
      2.56,
      2,
    );
  });

  test("leaves the beta as it is with no debt", () => {
    expect(runFinanceRule("betaWithDebt", [0.8601, 32.45, 0])).toBe(0.8601);
  });
});

describe("betaWithoutDebt, a beta without the company's own debt", () => {
  test("unlevers a film company's 1.25 to 1.1119 at a 36.1% tax rate and a 19.44% debt to equity ratio", () => {
    expect(runFinanceRule("betaWithoutDebt", [1.25, 36.1, 19.44])).toBeCloseTo(
      1.1119,
      4,
    );
  });

  test("unlevers 0.813 to 0.7205 at 40% and 21.41%", () => {
    expect(runFinanceRule("betaWithoutDebt", [0.813, 40, 21.41])).toBeCloseTo(
      0.7205,
      4,
    );
  });

  test("unlevers 1.24 to 1.0668 at 40% and 27.06%", () => {
    expect(runFinanceRule("betaWithoutDebt", [1.24, 40, 27.06])).toBeCloseTo(
      1.0668,
      4,
    );
  });

  test("leaves the beta as it is at a 100% tax rate", () => {
    expect(runFinanceRule("betaWithoutDebt", [1.25, 100, 19.44])).toBe(1.25);
  });
});

/** Interest coverage ratings: each band's lowest coverage and its spread, then the spread below every band. */
const ratings = [
  8.5, 0.4, 6.5, 0.7, 5.5, 0.85, 4.25, 1, 3, 1.3, 2.5, 2, 2.25, 3, 2, 4, 1.75,
  5.5, 1.5, 6.5, 1.25, 7.25, 0.8, 8.75, 0.65, 9.5, 0.2, 10.5, 12,
];

describe("band, the figure for the band an amount falls in", () => {
  test("gives a coverage of 23.10 the top band's 0.40%", () => {
    expect(runFinanceRule("band", [23.1, ...ratings])).toBe(0.4);
  });

  test("gives a coverage of 7.03 the AA band's 0.70%", () => {
    expect(runFinanceRule("band", [7.03, ...ratings])).toBe(0.7);
  });

  test("gives a coverage of 4.51 1.00%", () => {
    expect(runFinanceRule("band", [4.51, ...ratings])).toBe(1);
  });

  test("counts a band's lowest amount in that band: 8.5 gives 0.40%", () => {
    expect(runFinanceRule("band", [8.5, ...ratings])).toBe(0.4);
  });

  test("gives a coverage of 8.4999 the band below's 0.70%", () => {
    expect(runFinanceRule("band", [8.4999, ...ratings])).toBe(0.7);
  });

  test("gives a coverage of −3 the figure below every band, 12.00%", () => {
    expect(runFinanceRule("band", [-3, ...ratings])).toBe(12);
  });
});

describe("spreadForDebt, the spread consistent with the interest it implies", () => {
  const spreadFor = (debt: number) =>
    runFinanceRule("spreadForDebt", [10_032, debt, 2.75, ...ratings]);

  test("gives 13,784 of debt on 10,032 of operating income 0.40% at a 2.75% riskfree rate", () => {
    expect(spreadFor(13_784)).toBe(0.4);
  });

  test("settles 41,352 of debt at 0.70%, 1,427 of interest", () => {
    const spread = spreadFor(41_352);

    expect(spread).toBe(0.7);
    expect(runFinanceRule("percentage", [41_352, 2.75 + spread])).toBeCloseTo(
      1_427,
      0,
    );
  });

  test("gives 55,136 of debt 1.00%", () => {
    expect(spreadFor(55_136)).toBe(1);
  });

  test("settles 82,703 of debt at the worst consistent rating's 8.75%, 9,511 of interest", () => {
    const spread = spreadFor(82_703);

    expect(spread).toBe(8.75);
    expect(runFinanceRule("percentage", [82_703, 2.75 + spread])).toBeCloseTo(
      9_511,
      0,
    );
  });

  test("gives 96,487 of debt 8.75%, 11,096 of interest", () => {
    const spread = spreadFor(96_487);

    expect(spread).toBe(8.75);
    expect(runFinanceRule("percentage", [96_487, 2.75 + spread])).toBeCloseTo(
      11_096,
      0,
    );
  });

  test("gives no debt the top band's 0.40%", () => {
    expect(spreadFor(0)).toBe(0.4);
  });

  test("gives an operating loss of 500 the spread below every band, 12.00%", () => {
    expect(
      runFinanceRule("spreadForDebt", [-500, 41_352, 2.75, ...ratings]),
    ).toBe(12);
  });
});

describe("rateAtInflation, a rate moved to another inflation rate", () => {
  test("moves an 8.46% dollar cost of capital at 2% inflation to 15.90% at 9%", () => {
    expect(runFinanceRule("rateAtInflation", [8.46, 2, 9])).toBeCloseTo(
      15.9,
      2,
    );
  });

  test("moves a mining company's 11.23% at 2% inflation to 18.86% at 9%", () => {
    expect(runFinanceRule("rateAtInflation", [11.23, 2, 9])).toBeCloseTo(
      18.86,
      2,
    );
  });

  test("takes 2% inflation out of 6% to a real rate of 3.92%", () => {
    expect(runFinanceRule("rateAtInflation", [6, 2, 0])).toBeCloseTo(3.92, 2);
  });

  test("leaves a rate as it is at the same inflation", () => {
    expect(runFinanceRule("rateAtInflation", [5, 3, 3])).toBeCloseTo(5, 10);
  });
});

describe("chanceOfDefault, with nothing recovered", () => {
  test("finds a casino company's 13.54% yearly chance from a 19.132% yield and a 3% riskfree rate", () => {
    expect(runFinanceRule("chanceOfDefault", [19.132, 3])).toBeCloseTo(
      13.54,
      2,
    );
  });

  test("finds 5.4545% from a 10% yield and a 4% riskfree rate", () => {
    expect(runFinanceRule("chanceOfDefault", [10, 4])).toBeCloseTo(5.4545, 4);
  });

  test("finds no chance of default when the yield is the riskfree rate", () => {
    expect(runFinanceRule("chanceOfDefault", [4, 4])).toBe(0);
  });
});

describe("cumulativeNormal, the chance a standard normal outcome falls below a figure", () => {
  test("gives 0.5 below zero", () => {
    expect(runFinanceRule("cumulativeNormal", [0])).toBe(0.5);
  });

  test("gives 0.9451 below 1.5994", () => {
    expect(runFinanceRule("cumulativeNormal", [1.5994])).toBeCloseTo(0.9451, 4);
  });

  test("gives 0.6310 below 0.3345", () => {
    expect(runFinanceRule("cumulativeNormal", [0.3345])).toBeCloseTo(0.631, 4);
  });

  test("gives 0.9750 below 1.96", () => {
    expect(runFinanceRule("cumulativeNormal", [1.96])).toBeCloseTo(0.975, 4);
  });

  test("gives 0.025 below −1.96, the other tail", () => {
    expect(runFinanceRule("cumulativeNormal", [-1.96])).toBeCloseTo(
      0.024997895148220435,
      14,
    );
  });

  test("keeps seven figures far in the tail: 6.221e-16 below −8", () => {
    expect(
      runFinanceRule("cumulativeNormal", [-8]) / 6.22096057427182e-16,
    ).toBeCloseTo(1, 7);
  });

  test("gives nothing below −40 and everything below 40", () => {
    expect(runFinanceRule("cumulativeNormal", [-40])).toBe(0);
    expect(runFinanceRule("cumulativeNormal", [40])).toBe(1);
  });
});

describe("callOptionValue, by Black-Scholes with continuous rates", () => {
  test("values a patent as an option to wait at 906.88: 3,422 of value, 2,875 to develop, 17 years, 47.33%, 6.7% and a cost of waiting of 1/17", () => {
    expect(
      runFinanceRule("callOptionValue", [
        3_422,
        2_875,
        17,
        47.33,
        6.7,
        100 / 17,
      ]),
    ).toBeCloseTo(906.88, 2);
  });

  test("values the same patent at 906.87 with the standard deviation left unrounded from a variance of 0.224", () => {
    const deviation = runFinanceRule("multiply", [
      runFinanceRule("squareRoot", [0.224]),
      100,
    ]);

    expect(
      runFinanceRule("callOptionValue", [
        3_422,
        2_875,
        17,
        deviation,
        6.7,
        100 / 17,
      ]),
    ).toBeCloseTo(906.87, 2);
  });

  test("values a call on 544.22 at 600 over 20 years at 97.10", () => {
    expect(
      runFinanceRule("callOptionValue", [544.22, 600, 20, 17.32, 8, 5]),
    ).toBeCloseTo(97.1, 2);
  });

  test("values equity as a call at 75.94: assets of 100 and debt of 80 due in ten years", () => {
    expect(
      runFinanceRule("callOptionValue", [100, 80, 10, 40, 10, 0]),
    ).toBeCloseTo(75.94, 2);
  });

  test("values a year's call at the money at 10.4506 at 20% and 5%", () => {
    expect(
      runFinanceRule("callOptionValue", [100, 100, 1, 20, 5, 0]),
    ).toBeCloseTo(10.4506, 4);
  });

  test("values a call due now at what exercising it brings: 20", () => {
    expect(runFinanceRule("callOptionValue", [120, 100, 0, 30, 5, 2])).toBe(20);
  });

  test("values a call with a standard deviation beyond measure at the asset's value less its yield: 98.0199", () => {
    expect(
      runFinanceRule("callOptionValue", [100, 100, 1, 1e200, 5, 2]),
    ).toBeCloseTo(98.0199, 4);
  });
});

describe("putOptionValue, by Black-Scholes with continuous rates", () => {
  test("values an option to abandon at 73.23: 480 of value, 400 on abandoning, 5 years, 40%, 6% and a yield of 1/30", () => {
    expect(
      runFinanceRule("putOptionValue", [480, 400, 5, 40, 6, 100 / 30]),
    ).toBeCloseTo(73.23, 2);
  });

  test("values a year's put at the money at 5.5735, the call less what parity says", () => {
    const put = runFinanceRule("putOptionValue", [100, 100, 1, 20, 5, 0]);
    const call = runFinanceRule("callOptionValue", [100, 100, 1, 20, 5, 0]);

    expect(put).toBeCloseTo(5.5735, 4);
    expect(call - put).toBeCloseTo(100 - 100 * Math.exp(-0.05), 10);
  });

  test("values a put due now at what exercising it brings: 20", () => {
    expect(runFinanceRule("putOptionValue", [100, 120, 0, 30, 5, 2])).toBe(20);
  });

  test("values a put with a standard deviation beyond measure at the exercise price in today's money: 95.1229", () => {
    expect(
      runFinanceRule("putOptionValue", [100, 100, 1, 1e200, 5, 2]),
    ).toBeCloseTo(95.1229, 4);
  });
});

describe("median, the middle amount", () => {
  test("picks 15 from 8, 12, 15, 40 and 90, leaving the outlier out", () => {
    expect(runFinanceRule("median", [8, 12, 15, 40, 90])).toBe(15);
  });

  test("averages the two middle amounts of 8, 12, 15 and 40 to 13.5", () => {
    expect(runFinanceRule("median", [8, 12, 15, 40])).toBe(13.5);
  });

  test("picks the middle however the amounts are ordered", () => {
    expect(runFinanceRule("median", [90, 8, 40, 12, 15])).toBe(15);
  });
});

describe("the descriptions the Chatbot reads on every turn", () => {
  const described = (name: string) =>
    financeRules.find((rule) => rule.name === name)?.description;

  test("each is one line of 140 characters or fewer", () => {
    for (const { description } of financeRules) {
      expect(description).not.toContain("\n");
      expect(description.length).toBeLessThanOrEqual(140);
    }
  });

  test("each says which way an amount goes wherever a decimal and a percent would both read naturally", () => {
    expect(described("squareRoot")).toContain("a standard deviation of 50%");
    expect(described("presentValueOfGrowingPayments")).toContain(
      "the first payment (paid at the end of year one), the years",
    );
    expect(described("betaWithDebt")).toContain(
      "debt to equity ratio as a percent",
    );
    expect(described("betaWithoutDebt")).toContain(
      "debt to equity ratio as a percent",
    );
    expect(described("chanceOfDefault")).toContain("as a percent");
    expect(described("cumulativeNormal")).toContain(
      "from 0 to 1 and not a percent",
    );
    expect(described("callOptionValue")).toContain("as continuous percents");
    expect(described("putOptionValue")).toContain("as continuous percents");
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

  test("a rule of one amount says so in the singular", () => {
    expect(() => runFinanceRule("squareRoot", [4, 9])).toThrow(
      "squareRoot takes 1 amount, not 2.",
    );
  });

  test("divide needs an amount other than zero to divide by", () => {
    expect(() => runFinanceRule("divide", [5, 0])).toThrow(
      "divide needs an amount other than zero to divide by.",
    );
  });

  test("share needs a second amount other than zero", () => {
    expect(() => runFinanceRule("share", [5, 0])).toThrow(
      "share needs a second amount other than zero.",
    );
  });

  test("weightedAverage needs each amount followed by its weight", () => {
    expect(() => runFinanceRule("weightedAverage", [8, 60, 4])).toThrow(
      "weightedAverage needs each amount followed by its weight.",
    );
  });

  test("weightedAverage needs every weight to be zero or more", () => {
    expect(() => runFinanceRule("weightedAverage", [8, 60, 4, -10])).toThrow(
      "weightedAverage needs every weight to be zero or more.",
    );
  });

  test("weightedAverage needs the weights to add up to more than zero", () => {
    expect(() => runFinanceRule("weightedAverage", [8, 0, 4, 0])).toThrow(
      "weightedAverage needs the weights to add up to more than zero.",
    );
  });

  test("squareRoot needs an amount of zero or more", () => {
    expect(() => runFinanceRule("squareRoot", [-1])).toThrow(
      "squareRoot needs an amount of zero or more.",
    );
  });

  test("futureValue needs the years to be zero or more", () => {
    expect(() => runFinanceRule("futureValue", [1_000, -1, 10])).toThrow(
      "futureValue needs the years to be zero or more.",
    );
  });

  test("futureValue needs the rate to be −100% or more", () => {
    expect(() => runFinanceRule("futureValue", [1_000, 2, -101])).toThrow(
      "futureValue needs the rate to be −100% or more.",
    );
  });

  test("growthRate needs a starting amount above zero", () => {
    expect(() => runFinanceRule("growthRate", [0, 80, 10])).toThrow(
      "growthRate needs a starting amount above zero and an ending amount of zero or more.",
    );
  });

  test("growthRate needs an ending amount of zero or more", () => {
    expect(() => runFinanceRule("growthRate", [100, -1, 10])).toThrow(
      "growthRate needs a starting amount above zero and an ending amount of zero or more.",
    );
  });

  test("growthRate needs the years to be above zero", () => {
    expect(() => runFinanceRule("growthRate", [100, 121, 0])).toThrow(
      "growthRate needs the years to be above zero.",
    );
  });

  test("presentValueOfGrowingPayments needs the years to be zero or more", () => {
    expect(() =>
      runFinanceRule("presentValueOfGrowingPayments", [100, -1, 0, 10]),
    ).toThrow(
      "presentValueOfGrowingPayments needs the years to be zero or more.",
    );
  });

  test("presentValueOfGrowingPayments needs the growth rate and the rate to be above −100%", () => {
    expect(() =>
      runFinanceRule("presentValueOfGrowingPayments", [100, 5, -100, 10]),
    ).toThrow(
      "presentValueOfGrowingPayments needs the growth rate and the rate to be above −100%.",
    );
    expect(() =>
      runFinanceRule("presentValueOfGrowingPayments", [100, 5, 0, -100]),
    ).toThrow(
      "presentValueOfGrowingPayments needs the growth rate and the rate to be above −100%.",
    );
  });

  test("presentValueForever needs the rate to be above the growth rate", () => {
    expect(() => runFinanceRule("presentValueForever", [100, 5, 5])).toThrow(
      "presentValueForever needs the rate to be above the growth rate.",
    );
    expect(() => runFinanceRule("presentValueForever", [100, 6, 5])).toThrow(
      "presentValueForever needs the rate to be above the growth rate.",
    );
  });

  test("presentValueForever needs the growth rate and the rate to be above −100%", () => {
    expect(() =>
      runFinanceRule("presentValueForever", [100, -150, -120]),
    ).toThrow(
      "presentValueForever needs the growth rate and the rate to be above −100%.",
    );
    expect(() =>
      runFinanceRule("presentValueForever", [100, -250, 10]),
    ).toThrow(
      "presentValueForever needs the growth rate and the rate to be above −100%.",
    );
  });

  test("presentValueForever treats a rate a float's width above the growth rate as equal to it", () => {
    expect(() =>
      runFinanceRule("presentValueForever", [100, 5, 5.0000000001]),
    ).toThrow(
      "presentValueForever needs the rate to be above the growth rate.",
    );
  });

  test("yearlyPayment needs the years to be above zero", () => {
    expect(() => runFinanceRule("yearlyPayment", [1_000, 0, 10])).toThrow(
      "yearlyPayment needs the years to be above zero.",
    );
  });

  test("yearlyPayment needs the rate to be above −100%", () => {
    expect(() => runFinanceRule("yearlyPayment", [1_000, 5, -100])).toThrow(
      "yearlyPayment needs the rate to be above −100%.",
    );
  });

  test("internalRateOfReturn needs cash flows that change sign exactly once", () => {
    expect(() =>
      runFinanceRule("internalRateOfReturn", [-100, 230, -132]),
    ).toThrow(
      "internalRateOfReturn needs cash flows that change sign exactly once, such as an outlay and then returns.",
    );
    expect(() => runFinanceRule("internalRateOfReturn", [100, 110])).toThrow(
      "internalRateOfReturn needs cash flows that change sign exactly once, such as an outlay and then returns.",
    );
  });

  test("internalRateOfReturn needs a rate from −99.99% to 1,000,000%", () => {
    expect(() =>
      runFinanceRule("internalRateOfReturn", [-1_000_000, 1]),
    ).toThrow(
      "internalRateOfReturn needs a rate from −99.99% to 1,000,000% at which the cash flows are worth nothing.",
    );
  });

  test("payback needs an outlay first", () => {
    expect(() => runFinanceRule("payback", [0, 300, 400])).toThrow(
      "payback needs an outlay first: a cash flow today below zero.",
    );
  });

  test("payback needs the cash flows to earn back the outlay in the years given", () => {
    expect(() => runFinanceRule("payback", [-1_000, 300, 300])).toThrow(
      "payback needs the cash flows to earn back the outlay in the years given.",
    );
  });

  test("impliedReturn needs a price above zero", () => {
    expect(() => runFinanceRule("impliedReturn", [0, 5, 3])).toThrow(
      "impliedReturn needs a price above zero and payments of zero or more, the last above zero.",
    );
  });

  test("impliedReturn needs payments of zero or more, the last above zero", () => {
    expect(() => runFinanceRule("impliedReturn", [100, -1, 5, 3])).toThrow(
      "impliedReturn needs a price above zero and payments of zero or more, the last above zero.",
    );
    expect(() => runFinanceRule("impliedReturn", [100, 5, 0, 3])).toThrow(
      "impliedReturn needs a price above zero and payments of zero or more, the last above zero.",
    );
  });

  test("impliedReturn needs the growth rate to be above −100%", () => {
    expect(() => runFinanceRule("impliedReturn", [100, 5, -100])).toThrow(
      "impliedReturn needs the growth rate to be above −100%.",
    );
  });

  test("impliedReturn needs a price that a return up to 1,000,000% above the growth rate explains", () => {
    expect(() => runFinanceRule("impliedReturn", [0.0001, 1_000, 0])).toThrow(
      "impliedReturn needs a price that a return up to 1,000,000% above the growth rate explains.",
    );
  });

  test("expectedReturn takes a riskfree rate and at least one beta and premium", () => {
    expect(() => runFinanceRule("expectedReturn", [4, 1.2])).toThrow(
      "expectedReturn takes 3 or more amounts, not 2.",
    );
  });

  test("expectedReturn needs each beta followed by its premium", () => {
    expect(() => runFinanceRule("expectedReturn", [4, 1.2, 5, 0.5])).toThrow(
      "expectedReturn needs each beta followed by its premium.",
    );
  });

  test("betaWithDebt and betaWithoutDebt need the tax rate to be from 0% to 100%", () => {
    expect(() => runFinanceRule("betaWithDebt", [0.8, -1, 20])).toThrow(
      "betaWithDebt needs the tax rate to be from 0% to 100%.",
    );
    expect(() => runFinanceRule("betaWithoutDebt", [0.8, 101, 20])).toThrow(
      "betaWithoutDebt needs the tax rate to be from 0% to 100%.",
    );
  });

  test("betaWithDebt and betaWithoutDebt need the debt to equity ratio to be zero or more", () => {
    expect(() => runFinanceRule("betaWithDebt", [0.8, 25, -1])).toThrow(
      "betaWithDebt needs the debt to equity ratio to be zero or more.",
    );
    expect(() => runFinanceRule("betaWithoutDebt", [0.8, 25, -1])).toThrow(
      "betaWithoutDebt needs the debt to equity ratio to be zero or more.",
    );
  });

  test("band needs each band's lowest amount and its figure, then the figure below every band", () => {
    expect(() => runFinanceRule("band", [5, 8.5, 0.4, 6.5, 0.7])).toThrow(
      "band needs each band's lowest amount and its figure, then the figure below every band.",
    );
  });

  test("band needs the bands' lowest amounts to fall from the first band to the last", () => {
    expect(() => runFinanceRule("band", [5, 4, 1, 6, 2, 3])).toThrow(
      "band needs the bands' lowest amounts to fall from the first band to the last.",
    );
    expect(() => runFinanceRule("band", [5, 4, 1, 4, 2, 3])).toThrow(
      "band needs the bands' lowest amounts to fall from the first band to the last.",
    );
  });

  test("spreadForDebt needs a table as band takes it", () => {
    expect(() =>
      runFinanceRule("spreadForDebt", [1_000, 100, 3, 8, 0.5, 4, 1, 3, 2]),
    ).toThrow(
      "spreadForDebt needs each band's lowest amount and its figure, then the figure below every band.",
    );
    expect(() =>
      runFinanceRule("spreadForDebt", [1_000, 100, 3, 4, 0.5, 8, 1, 3]),
    ).toThrow(
      "spreadForDebt needs the bands' lowest amounts to fall from the first band to the last.",
    );
  });

  test("spreadForDebt needs each band's spread to be at least the spread of the band above it", () => {
    expect(() =>
      runFinanceRule("spreadForDebt", [1_000, 100, 3, 8, 2, 4, 1, 0.5]),
    ).toThrow(
      "spreadForDebt needs each band's spread to be at least the spread of the band above it.",
    );
  });

  test("spreadForDebt needs the debt to be zero or more", () => {
    expect(() =>
      runFinanceRule("spreadForDebt", [1_000, -1, 3, 8, 0.5, 4, 1, 3]),
    ).toThrow("spreadForDebt needs the debt to be zero or more.");
  });

  test("spreadForDebt needs a spread that the interest it implies leaves unchanged", () => {
    expect(() =>
      runFinanceRule("spreadForDebt", [-10, 1_000, 5, -0.1, 1, 10]),
    ).toThrow(
      "spreadForDebt needs a spread that the interest it implies leaves unchanged.",
    );
  });

  test("rateAtInflation needs the rate and both inflation rates to be above −100%", () => {
    expect(() => runFinanceRule("rateAtInflation", [-100, 2, 9])).toThrow(
      "rateAtInflation needs the rate and both inflation rates to be above −100%.",
    );
    expect(() => runFinanceRule("rateAtInflation", [8, -100, 9])).toThrow(
      "rateAtInflation needs the rate and both inflation rates to be above −100%.",
    );
    expect(() => runFinanceRule("rateAtInflation", [8, 2, -100])).toThrow(
      "rateAtInflation needs the rate and both inflation rates to be above −100%.",
    );
  });

  test("chanceOfDefault needs the bond's yield to be at least the riskfree rate", () => {
    expect(() => runFinanceRule("chanceOfDefault", [3, 4])).toThrow(
      "chanceOfDefault needs the bond's yield to be at least the riskfree rate.",
    );
  });

  test("chanceOfDefault needs the bond's yield to be above −100%", () => {
    expect(() => runFinanceRule("chanceOfDefault", [-100, -150])).toThrow(
      "chanceOfDefault needs the bond's yield to be above −100%.",
    );
  });

  test("chanceOfDefault needs the riskfree rate to be above −100%, or the chance would pass 100%", () => {
    expect(() => runFinanceRule("chanceOfDefault", [5, -150])).toThrow(
      "chanceOfDefault needs the riskfree rate to be above −100%.",
    );
  });

  test("callOptionValue and putOptionValue need the asset's value and the exercise price to be above zero", () => {
    expect(() =>
      runFinanceRule("callOptionValue", [0, 100, 1, 20, 5, 0]),
    ).toThrow(
      "callOptionValue needs the asset's value and the exercise price to be above zero.",
    );
    expect(() =>
      runFinanceRule("putOptionValue", [100, 0, 1, 20, 5, 0]),
    ).toThrow(
      "putOptionValue needs the asset's value and the exercise price to be above zero.",
    );
  });

  test("callOptionValue and putOptionValue need the years to be zero or more", () => {
    expect(() =>
      runFinanceRule("callOptionValue", [100, 100, -1, 20, 5, 0]),
    ).toThrow("callOptionValue needs the years to be zero or more.");
    expect(() =>
      runFinanceRule("putOptionValue", [100, 100, -1, 20, 5, 0]),
    ).toThrow("putOptionValue needs the years to be zero or more.");
  });

  test("callOptionValue and putOptionValue need the standard deviation to be zero or more", () => {
    expect(() =>
      runFinanceRule("callOptionValue", [100, 100, 1, -20, 5, 0]),
    ).toThrow(
      "callOptionValue needs the standard deviation to be zero or more.",
    );
    expect(() =>
      runFinanceRule("putOptionValue", [100, 100, 1, -20, 5, 0]),
    ).toThrow(
      "putOptionValue needs the standard deviation to be zero or more.",
    );
  });
});

// The rules added for Statistics for Finance and Fundamentals of Finance.
// Every expected figure was worked a second way in python3: with its
// statistics module (stdev, correlation, linear_regression, quantiles by the
// inclusive method) or math.log where it has the measure, and with exact
// fractions throughout, the two agreeing to every figure written here.

/** Maya's sales on her first eleven trading days in October. */
const octoberDays = [170, 140, 185, 205, 180, 230, 195, 215, 260, 220, 200];

/** Ten winter mornings, each temperature in degrees then the hot chocolates sold. */
const winterMornings = [
  1, 14, 2, 10, 4, 12, 5, 8, 6, 9, 6, 6, 8, 3, 9, 4, 11, 3, 12, 1,
];

/** The first of Anscombe's four sets, each x then its y. */
const anscombe = [
  10, 8.04, 8, 6.95, 13, 7.58, 9, 8.81, 11, 8.33, 14, 9.96, 6, 7.24, 4, 4.26,
  12, 10.84, 7, 4.82, 5, 5.68,
];

describe("standardDeviation, the sample standard deviation", () => {
  test("spreads Maya's eleven October days 32.09 either side of their 200 average", () => {
    expect(runFinanceRule("standardDeviation", octoberDays)).toBeCloseTo(
      32.09361307176243,
      12,
    );
  });

  test("spreads eight years' gaps from the expected return by 20", () => {
    expect(
      runFinanceRule("standardDeviation", [30, -20, 10, -30, 20, 0, -10, 0]),
    ).toBeCloseTo(20, 12);
  });

  test("divides by one less than the count: 2, 4, 4, 4, 5, 5, 7 and 9 give 2.1381, not the 2 of the whole population", () => {
    expect(
      runFinanceRule("standardDeviation", [2, 4, 4, 4, 5, 5, 7, 9]),
    ).toBeCloseTo(2.138089935299395, 14);
  });

  test("spreads the fewest amounts it takes, 1 and 3, by the square root of 2", () => {
    expect(runFinanceRule("standardDeviation", [1, 3])).toBeCloseTo(
      Math.SQRT2,
      15,
    );
  });

  test("finds no spread at all in amounts that are all the same", () => {
    expect(runFinanceRule("standardDeviation", [5, 5, 5])).toBe(0);
    expect(runFinanceRule("standardDeviation", [0.1, 0.1, 0.1])).toBe(0);
  });

  test("spreads three zeros and a 4 by 2", () => {
    expect(runFinanceRule("standardDeviation", [0, 0, 0, 4])).toBeCloseTo(
      2,
      15,
    );
  });

  test("spreads amounts below zero as it spreads the same amounts above it", () => {
    expect(runFinanceRule("standardDeviation", [-4, -7, -13, -16])).toBeCloseTo(
      5.477225575051661,
      14,
    );
  });

  test("keeps its digits for amounts a billion from zero and close together", () => {
    expect(
      runFinanceRule("standardDeviation", [
        1e9 + 4,
        1e9 + 7,
        1e9 + 13,
        1e9 + 16,
      ]),
    ).toBeCloseTo(5.477225575051661, 14);
  });

  test("keeps its digits for amounts far smaller and far larger than any a float can square", () => {
    // Each spread is compared as a share of the one worked out, so that a
    // spread of 0 for amounts near 1e−170 cannot pass as close enough.
    expect(
      runFinanceRule("standardDeviation", [1e-170, 2e-170, 3e-170]) / 1e-170,
    ).toBeCloseTo(1, 14);
    expect(
      runFinanceRule("standardDeviation", [1e-200, 2e-200, 3e-200]) / 1e-200,
    ).toBeCloseTo(1, 14);
    expect(
      runFinanceRule("standardDeviation", [1e200, -1e200]) / 1e200,
    ).toBeCloseTo(Math.SQRT2, 14);
  });

  test("spreads the thousand amounts 1 to 1,000 by 288.82", () => {
    const thousand = Array.from({ length: 1_000 }, (_, index) => index + 1);

    expect(runFinanceRule("standardDeviation", thousand)).toBeCloseTo(
      288.8194360957494,
      12,
    );
  });
});

describe("correlation, how closely pairs keep to a straight line", () => {
  test("finds −0.9344 between ten winter mornings' temperatures and the hot chocolates sold", () => {
    expect(runFinanceRule("correlation", winterMornings)).toBeCloseTo(
      -0.9344184402913376,
      14,
    );
  });

  test("finds exactly 1 for pairs on a rising line", () => {
    expect(runFinanceRule("correlation", [1, 2, 2, 4, 3, 6])).toBe(1);
    expect(runFinanceRule("correlation", [0.1, 0.3, 0.2, 0.6, 0.3, 0.9])).toBe(
      1,
    );
  });

  test("finds exactly −1 for pairs on a falling line", () => {
    expect(runFinanceRule("correlation", [1, 0.3, 2, 0.2, 3, 0.1])).toBe(-1);
  });

  test("finds 0.8164 for the first of Anscombe's sets", () => {
    expect(runFinanceRule("correlation", anscombe)).toBeCloseTo(
      0.81642051634484,
      14,
    );
  });

  test("finds 1 or −1 for the fewest pairs it takes, two, which always lie on a line", () => {
    expect(runFinanceRule("correlation", [1, 5, 2, 3])).toBe(-1);
  });

  test("finds 0 when y rises and falls back as x rises", () => {
    expect(runFinanceRule("correlation", [1, 1, 2, 3, 3, 1])).toBe(0);
  });

  test("keeps its digits for xs a billion from zero and close together", () => {
    expect(
      runFinanceRule("correlation", [1e9 + 1, 2, 1e9 + 2, 4, 1e9 + 3, 7]),
    ).toBeCloseTo(0.9933992677987828, 14);
  });

  test("finds the same 0.9820 for amounts far smaller and far larger than any a float can square", () => {
    const ordinary = runFinanceRule("correlation", [1, 1, 2, 2, 3, 4]);

    expect(ordinary).toBeCloseTo(0.9819805060619657, 15);
    for (const pairs of [
      [1e200, 1, 2e200, 2, 3e200, 4],
      [1e-200, 1, 2e-200, 2, 3e-200, 4],
      [1e-160, 1e10, 2e-160, 2e10, 3e-160, 4e10],
    ]) {
      expect(runFinanceRule("correlation", pairs)).toBeCloseTo(ordinary, 15);
    }
  });

  test("never passes 1 for pairs on a straight line, however the rounding falls", () => {
    for (let count = 2; count <= 12; count += 1) {
      for (let rise = 1; rise <= 30; rise += 1) {
        const line = Array.from({ length: count }, (_, index) => [
          0.7 + index * 0.1,
          rise * 0.37 * index - 3,
        ]).flat();
        const correlation = runFinanceRule("correlation", line);

        expect(correlation).toBeLessThanOrEqual(1);
        expect(correlation).toBeCloseTo(1, 14);
      }
    }
  });

  test("finds 1 for ten thousand pairs on a line and 0.9683 between ten thousand xs and their squares", () => {
    const xs = Array.from({ length: 10_000 }, (_, index) => index + 1);

    expect(
      runFinanceRule(
        "correlation",
        xs.flatMap((x) => [x, 2 * x + 1]),
      ),
    ).toBeCloseTo(1, 14);
    expect(
      runFinanceRule(
        "correlation",
        xs.flatMap((x) => [x, x * x]),
      ),
    ).toBeCloseTo(0.9682518884475279, 13);
  });
});

describe("slope, the change in y for one more x", () => {
  test("loses 1.106 hot chocolates for each degree warmer on ten winter mornings", () => {
    expect(runFinanceRule("slope", winterMornings)).toBeCloseTo(-655 / 592, 14);
  });

  test("rises 2.5 for each x through 2, 4 and 7", () => {
    expect(runFinanceRule("slope", [1, 2, 2, 4, 3, 7])).toBeCloseTo(2.5, 14);
  });

  test("finds 0.5001 for the first of Anscombe's sets", () => {
    expect(runFinanceRule("slope", anscombe)).toBeCloseTo(
      0.5000909090909091,
      14,
    );
  });

  test("finds −2 through the fewest pairs it takes, two", () => {
    expect(runFinanceRule("slope", [1, 5, 2, 3])).toBeCloseTo(-2, 14);
  });

  test("finds 0 when every y is the same", () => {
    expect(runFinanceRule("slope", [1, 5, 2, 5, 3, 5])).toBe(0);
  });

  test("finds 0 for ys that fall and rise again either side of an x of zero", () => {
    expect(runFinanceRule("slope", [-2, 4, -1, 1, 0, 0, 1, 1, 2, 4])).toBe(0);
  });

  test("keeps its digits for xs a billion from zero and close together", () => {
    expect(
      runFinanceRule("slope", [1e9 + 1, 2, 1e9 + 2, 4, 1e9 + 3, 7]),
    ).toBeCloseTo(2.5, 14);
  });

  test("keeps its digits for xs far smaller and far larger than any a float can square", () => {
    // Each slope is compared as a share of the one worked out, so that a
    // slope of 0 for xs near 1e200 cannot pass as close enough.
    expect(
      runFinanceRule("slope", [1e-160, 1, 2e-160, 2, 3e-160, 3]) / 1e160,
    ).toBeCloseTo(1, 14);
    expect(
      runFinanceRule("slope", [1e200, 1, 2e200, 2, 3e200, 4]) / 1e-200,
    ).toBeCloseTo(1.5, 14);
  });

  test("finds 2 for ten thousand pairs on a line and 10,001, twice the xs' mean, for the squares of the xs 1 to 10,000", () => {
    // The squares lie evenly either side of the xs' mean, so only twice the
    // mean is left of the slope.
    const xs = Array.from({ length: 10_000 }, (_, index) => index + 1);

    expect(
      runFinanceRule(
        "slope",
        xs.flatMap((x) => [x, 2 * x + 1]),
      ),
    ).toBeCloseTo(2, 12);
    expect(
      runFinanceRule(
        "slope",
        xs.flatMap((x) => [x, x * x]),
      ),
    ).toBeCloseTo(10_001, 9);
  });
});

describe("percentile, by the inclusive method", () => {
  test("puts the 25th percentile of Maya's October days at 182.50", () => {
    expect(runFinanceRule("percentile", [...octoberDays, 25])).toBe(182.5);
  });

  test("puts the 100th percentile of ten runs of coin tosses at the most heads, 58", () => {
    expect(
      runFinanceRule(
        "percentile",
        [52, 58, 51, 48, 46, 51, 46, 51, 50, 44, 100],
      ),
    ).toBe(58);
  });

  test("gives 1.9 for the 30th percentile of 1, 3, 2 and 4, as Excel's own example of PERCENTILE.INC", () => {
    expect(runFinanceRule("percentile", [1, 3, 2, 4, 30])).toBeCloseTo(1.9, 14);
  });

  test("gives the smallest amount at 0, the median at 50 and 217.50 at 75", () => {
    expect(runFinanceRule("percentile", [...octoberDays, 0])).toBe(140);
    expect(runFinanceRule("percentile", [...octoberDays, 50])).toBe(
      runFinanceRule("median", octoberDays),
    );
    expect(runFinanceRule("percentile", [...octoberDays, 75])).toBe(217.5);
  });

  test("gives each tenth of eleven amounts the next amount up, as Python's inclusive deciles do", () => {
    const deciles = [10, 20, 30, 40, 50, 60, 70, 80, 90].map((percentile) =>
      runFinanceRule("percentile", [...octoberDays, percentile]),
    );

    expect(deciles).toEqual([170, 180, 185, 195, 200, 205, 215, 220, 230]);
  });

  test("goes by straight line between the fewest amounts it takes, two: 40% of the way from 10 to 20 is 14", () => {
    expect(runFinanceRule("percentile", [10, 20, 40])).toBeCloseTo(14, 14);
  });

  test("gives amounts that are all the same at every percentile", () => {
    expect(runFinanceRule("percentile", [7, 7, 7, 37.5])).toBe(7);
  });

  test("ranks amounts below zero: the 75th percentile of −5, −1, −3 and −2 is −1.75", () => {
    expect(runFinanceRule("percentile", [-5, -1, -3, -2, 75])).toBe(-1.75);
  });

  test("leaves the amounts it was given in their order", () => {
    const amounts = [...octoberDays, 25];
    runFinanceRule("percentile", amounts);

    expect(amounts).toEqual([...octoberDays, 25]);
  });

  test("puts the 90th percentile of the thousand amounts 1 to 1,000, given highest first, at 900.1", () => {
    const thousand = Array.from({ length: 1_000 }, (_, index) => 1_000 - index);

    expect(runFinanceRule("percentile", [...thousand, 90])).toBeCloseTo(
      900.1,
      12,
    );
    expect(runFinanceRule("percentile", [...thousand, 100])).toBe(1_000);
  });
});

describe("pick, the amount at a position", () => {
  /** Maya's sales in each month of her first year. */
  const months = [
    2_400, 2_000, 2_600, 3_200, 3_800, 4_400, 4_800, 4_600, 3_800, 3_200, 2_800,
    2_400,
  ];

  test("picks the fourth of twelve months, 3,200", () => {
    expect(runFinanceRule("pick", [...months, 4])).toBe(3_200);
  });

  test("picks the first and the last of the fewest amounts it takes, two", () => {
    expect(runFinanceRule("pick", [5, 9, 1])).toBe(5);
    expect(runFinanceRule("pick", [5, 9, 2])).toBe(9);
  });

  test("picks an amount of zero or below zero as it is", () => {
    expect(runFinanceRule("pick", [0, -3, 2, 1])).toBe(0);
    expect(runFinanceRule("pick", [0, -3, 2, 2])).toBe(-3);
  });

  test("picks the first and the thousandth of a thousand amounts, and no amount past them", () => {
    const thousand = Array.from({ length: 1_000 }, (_, index) => 10 * index);

    expect(runFinanceRule("pick", [...thousand, 1])).toBe(0);
    expect(runFinanceRule("pick", [...thousand, 1_000])).toBe(9_990);
    expect(() => runFinanceRule("pick", [...thousand, 1_001])).toThrow(
      "pick needs the position to be a whole number from 1 to 1000, the count of amounts.",
    );
  });
});

describe("naturalLog, the natural log", () => {
  test("gives 2.996 for 20 and 4.868 for 130", () => {
    expect(runFinanceRule("naturalLog", [20])).toBeCloseTo(
      2.995732273553991,
      15,
    );
    expect(runFinanceRule("naturalLog", [130])).toBeCloseTo(
      4.867534450455582,
      15,
    );
  });

  test("gives 0 for 1 and 1 for e", () => {
    expect(runFinanceRule("naturalLog", [1])).toBe(0);
    expect(runFinanceRule("naturalLog", [Math.E])).toBeCloseTo(1, 15);
  });

  test("gives a log below zero for an amount below 1: −0.6931 for a half", () => {
    expect(runFinanceRule("naturalLog", [0.5])).toBeCloseTo(-Math.LN2, 15);
  });

  test("gives a figure for the largest amount a float holds and the smallest above zero", () => {
    expect(runFinanceRule("naturalLog", [Number.MAX_VALUE])).toBeCloseTo(
      709.782712893384,
      12,
    );
    expect(runFinanceRule("naturalLog", [Number.MIN_VALUE])).toBeCloseTo(
      -744.4400719213812,
      12,
    );
  });
});

describe("the descriptions of the Statistics for Finance and Fundamentals of Finance rules", () => {
  const described = (name: string) =>
    financeRules.find((rule) => rule.name === name)?.description;

  test("each says which way an amount goes wherever a decimal and a percent would both read naturally", () => {
    expect(described("standardDeviation")).toContain("in the amounts' units");
    expect(described("correlation")).toContain(
      "from −1 to 1 and not a percent",
    );
    expect(described("percentile")).toContain("the percentile, from 0 to 100");
    expect(described("naturalLog")).toContain("not a percent");
  });

  test("each says its amounts in order: a list first, its setting last, and pairs each x then its y", () => {
    expect(described("percentile")).toContain(
      "the amounts in turn, then the percentile",
    );
    expect(described("pick")).toContain(
      "the amounts in turn, then the position, counted from 1",
    );
    expect(described("correlation")).toContain("each x, then its y, in turn");
    expect(described("slope")).toContain("each x, then its y, in turn");
  });
});

describe("the Statistics for Finance and Fundamentals of Finance rules refuse what they cannot work out", () => {
  test("standardDeviation needs at least two amounts", () => {
    expect(() => runFinanceRule("standardDeviation", [200])).toThrow(
      "standardDeviation takes 2 or more amounts, not 1.",
    );
  });

  test("standardDeviation gives no figure, never a wrong one, for amounts too far apart for a float or a spread too near zero to keep its digits", () => {
    expect(() =>
      runFinanceRule("standardDeviation", [
        Number.MAX_VALUE,
        -Number.MAX_VALUE,
      ]),
    ).toThrow("standardDeviation gave no figure for these amounts.");
    expect(() =>
      runFinanceRule("standardDeviation", [
        Number.MIN_VALUE,
        2 * Number.MIN_VALUE,
        3 * Number.MIN_VALUE,
      ]),
    ).toThrow("standardDeviation gave no figure for these amounts.");
  });

  test("correlation and slope need at least two pairs", () => {
    expect(() => runFinanceRule("correlation", [1, 14])).toThrow(
      "correlation takes 4 or more amounts, not 2.",
    );
    expect(() => runFinanceRule("slope", [1, 14])).toThrow(
      "slope takes 4 or more amounts, not 2.",
    );
  });

  test("correlation and slope need each x followed by its y", () => {
    expect(() => runFinanceRule("correlation", [1, 14, 2, 10, 4])).toThrow(
      "correlation needs each x followed by its y.",
    );
    expect(() => runFinanceRule("slope", [1, 14, 2, 10, 4])).toThrow(
      "slope needs each x followed by its y.",
    );
  });

  test("correlation and slope need x values that are not all the same", () => {
    expect(() => runFinanceRule("correlation", [3, 14, 3, 10, 3, 12])).toThrow(
      "correlation needs x values that are not all the same.",
    );
    expect(() => runFinanceRule("slope", [3, 14, 3, 10, 3, 12])).toThrow(
      "slope needs x values that are not all the same.",
    );
  });

  test("correlation needs y values that are not all the same", () => {
    expect(() => runFinanceRule("correlation", [1, 5, 2, 5, 3, 5])).toThrow(
      "correlation needs y values that are not all the same.",
    );
  });

  test("correlation and slope take xs, and correlation ys, that are the same on paper but a rounding apart as all the same", () => {
    expect(() =>
      runFinanceRule("slope", [0.1 + 0.2, 1, 0.3, 2, 0.3, 3]),
    ).toThrow("slope needs x values that are not all the same.");
    expect(() =>
      runFinanceRule("correlation", [0.1 + 0.2, 1, 0.3, 2, 0.3, 4]),
    ).toThrow("correlation needs x values that are not all the same.");
    expect(() =>
      runFinanceRule("correlation", [1, 0.1 + 0.2, 2, 0.3, 3, 0.3]),
    ).toThrow("correlation needs y values that are not all the same.");
  });

  test("correlation and slope take xs no further apart than a trillionth of their size as all the same", () => {
    expect(() =>
      runFinanceRule("slope", [1e6, 2, 1e6 + 5e-7, 4, 1e6 - 5e-7, 7]),
    ).toThrow("slope needs x values that are not all the same.");
  });

  test("correlation and slope still tell apart xs that differ only from their twelfth figure", () => {
    // 2 to the 20th, then a 2 to the −16th and two of them above it: the
    // farthest is a little under three hundred-billionths of the size away.
    const step = 2 ** -16;
    const close = [2 ** 20, 2, 2 ** 20 + step, 4, 2 ** 20 + 2 * step, 7];

    expect(runFinanceRule("slope", close)).toBe(163_840);
    expect(runFinanceRule("correlation", close)).toBeCloseTo(
      0.9933992677987828,
      14,
    );
  });

  test("correlation and slope give no figure, never a wrong one, for amounts too far apart for a float", () => {
    expect(() =>
      runFinanceRule("correlation", [
        Number.MAX_VALUE,
        1,
        -Number.MAX_VALUE,
        2,
        0,
        4,
      ]),
    ).toThrow("correlation gave no figure for these amounts.");
    expect(() =>
      runFinanceRule("slope", [
        Number.MAX_VALUE,
        1,
        -Number.MAX_VALUE,
        2,
        0,
        4,
      ]),
    ).toThrow("slope gave no figure for these amounts.");
  });

  test("slope gives no figure, never a wrong one, for a slope out of a float's reach or too near zero to keep its digits", () => {
    expect(() =>
      runFinanceRule("slope", [1e-200, 1e200, 2e-200, 2e200, 3e-200, 4e200]),
    ).toThrow("slope gave no figure for these amounts.");
    expect(() =>
      runFinanceRule("slope", [1e200, 1e-200, 2e200, 2e-200, 3e200, 4e-200]),
    ).toThrow("slope gave no figure for these amounts.");
  });

  test("percentile needs at least two amounts and the percentile", () => {
    expect(() => runFinanceRule("percentile", [200, 25])).toThrow(
      "percentile takes 3 or more amounts, not 2.",
    );
  });

  test("percentile needs the percentile to be from 0 to 100", () => {
    expect(() => runFinanceRule("percentile", [10, 20, -0.0001])).toThrow(
      "percentile needs the percentile to be from 0 to 100.",
    );
    expect(() => runFinanceRule("percentile", [10, 20, 100.0001])).toThrow(
      "percentile needs the percentile to be from 0 to 100.",
    );
  });

  test("pick needs at least two amounts and the position", () => {
    expect(() => runFinanceRule("pick", [2_400, 1])).toThrow(
      "pick takes 3 or more amounts, not 2.",
    );
  });

  test("pick needs the position to be a whole number from 1 to the count of amounts", () => {
    for (const position of [0, -1, 3, 1.5, 1.0000000000000002]) {
      expect(() => runFinanceRule("pick", [5, 9, position])).toThrow(
        "pick needs the position to be a whole number from 1 to 2, the count of amounts.",
      );
    }
  });

  test("naturalLog takes one amount", () => {
    expect(() => runFinanceRule("naturalLog", [20, 130])).toThrow(
      "naturalLog takes 1 amount, not 2.",
    );
  });

  test("naturalLog needs an amount above zero", () => {
    for (const amount of [0, -0, -1]) {
      expect(() => runFinanceRule("naturalLog", [amount])).toThrow(
        "naturalLog needs an amount above zero.",
      );
    }
  });
});
