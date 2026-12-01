// Finance rules: the checked calculations a Widget's figures are worked out
// with, called by name. Plain arithmetic only, so they run in the browser too.
// A percent is given in points: 10 means 10%.

type FinanceRule = {
  /** What the rule works out, and from which amounts, in order. */
  description: string;
  inputs: { fewest: number; most: number };
  run: (inputs: readonly number[]) => number;
  refuse?: (inputs: readonly number[]) => string | undefined;
};

const rules = {
  add: {
    description: "Adds the amounts.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (amounts) => amounts.reduce((total, amount) => total + amount, 0),
  },
  subtract: {
    description: "The first amount less the others.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: ([from, ...amounts]) =>
      amounts.reduce((left, amount) => left - amount, from),
  },
  smaller: {
    description: "The smaller of two amounts, for who is paid first.",
    inputs: { fewest: 2, most: 2 },
    run: ([first, second]) => Math.min(first, second),
  },
  percentage: {
    description: "A percentage of an amount: the amount, then the percent.",
    inputs: { fewest: 2, most: 2 },
    run: ([amount, percent]) => (amount * percent) / 100,
  },
  tax: {
    description:
      "Tax on taxable income: the income, then the rate. There is no tax when the income is below zero.",
    inputs: { fewest: 2, most: 2 },
    run: ([income, percent]) => (Math.max(income, 0) * percent) / 100,
  },
  presentValue: {
    description:
      "The present value of one payment: the payment, the years until it is paid, then the rate.",
    inputs: { fewest: 3, most: 3 },
    run: ([payment, years, percent]) => payment / (1 + percent / 100) ** years,
    refuse: ([, years]) =>
      years < 0 ? "needs the years to be zero or more" : undefined,
  },
  presentValueOfPayments: {
    description:
      "The present value of a run of payments: a payment at the end of each year in turn, then the rate.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (inputs) => {
      const payments = inputs.slice(0, -1);
      const percent = inputs[inputs.length - 1];
      return payments.reduce(
        (total, payment, index) =>
          total + payment / (1 + percent / 100) ** (index + 1),
        0,
      );
    },
  },
  // Added for Corporate Finance and Valuation.
  multiply: {
    description: "The amounts multiplied together.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (amounts) => amounts.reduce((product, amount) => product * amount, 1),
  },
  divide: {
    description: "The first amount divided by the second.",
    inputs: { fewest: 2, most: 2 },
    run: ([amount, by]) => amount / by,
    refuse: ([, by]) =>
      by === 0 ? "needs an amount other than zero to divide by" : undefined,
  },
  larger: {
    description: "The larger of two amounts, for nothing below zero.",
    inputs: { fewest: 2, most: 2 },
    run: ([first, second]) => Math.max(first, second),
  },
  share: {
    description:
      "The first amount as a percent of the second, which also divides an amount by a percent.",
    inputs: { fewest: 2, most: 2 },
    run: ([part, whole]) => (part / whole) * 100,
    refuse: ([, whole]) =>
      whole === 0 ? "needs a second amount other than zero" : undefined,
  },
  mean: {
    description: "The plain average of the amounts.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (amounts) =>
      amounts.reduce((total, amount) => total + amount, 0) / amounts.length,
  },
  weightedAverage: {
    description:
      "The weighted average of the amounts, such as a cost of capital: each amount, then its weight, in turn.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (pairs) => {
      let total = 0;
      let weights = 0;
      for (let index = 0; index < pairs.length; index += 2) {
        total += pairs[index] * pairs[index + 1];
        weights += pairs[index + 1];
      }
      return total / weights;
    },
    refuse: (pairs) => {
      if (pairs.length % 2 !== 0) {
        return "needs each amount followed by its weight";
      }
      const weights = pairs.filter((_, index) => index % 2 === 1);
      if (weights.some((weight) => weight < 0)) {
        return "needs every weight to be zero or more";
      }
      if (weights.reduce((total, weight) => total + weight, 0) <= 0) {
        return "needs the weights to add up to more than zero";
      }
      return undefined;
    },
  },
  squareRoot: {
    description:
      "The square root of an amount, such as a correlation from an R squared. A variance of 0.25 gives 0.5, a standard deviation of 50%.",
    inputs: { fewest: 1, most: 1 },
    run: ([amount]) => Math.sqrt(amount),
    refuse: ([amount]) =>
      amount < 0 ? "needs an amount of zero or more" : undefined,
  },
  afterTax: {
    description:
      "What is left of an amount after tax, even below zero: the amount, then the tax rate.",
    inputs: { fewest: 2, most: 2 },
    run: ([amount, percent]) => amount * (1 - percent / 100),
  },
  futureValue: {
    description:
      "What an amount grows to: the amount, the years it grows, then the rate.",
    inputs: { fewest: 3, most: 3 },
    run: ([amount, years, percent]) => amount * (1 + percent / 100) ** years,
    refuse: ([, years, percent]) => {
      if (years < 0) return "needs the years to be zero or more";
      if (percent < -100) return "needs the rate to be −100% or more";
      return undefined;
    },
  },
  growthRate: {
    description:
      "The yearly compound growth from one amount to another: the starting amount, the ending amount, then the years.",
    inputs: { fewest: 3, most: 3 },
    run: ([from, to, years]) => ((to / from) ** (1 / years) - 1) * 100,
    refuse: ([from, to, years]) => {
      if (from <= 0 || to < 0) {
        return "needs a starting amount above zero and an ending amount of zero or more";
      }
      if (years <= 0) return "needs the years to be above zero";
      return undefined;
    },
  },
  presentValueOfGrowingPayments: {
    description:
      "The present value of a run growing each year: the first payment (paid at the end of year one), the years, the growth rate, then the rate.",
    inputs: { fewest: 4, most: 4 },
    run: ([first, years, growth, percent]) =>
      growingPayments(first, years, growth, percent),
    refuse: ([, years, growth, percent]) => {
      if (years < 0) return "needs the years to be zero or more";
      if (growth <= -100 || percent <= -100) {
        return "needs the growth rate and the rate to be above −100%";
      }
      return undefined;
    },
  },
  presentValueForever: {
    description:
      "The present value of payments growing forever: next year's payment, the growth rate, then the rate, above the growth rate.",
    inputs: { fewest: 3, most: 3 },
    run: ([payment, growth, percent]) => payment / ((percent - growth) / 100),
    refuse: ([, growth, percent]) => {
      if (growth <= -100 || percent <= -100) {
        return "needs the growth rate and the rate to be above −100%";
      }
      if (percent - growth <= 1e-9) {
        return "needs the rate to be above the growth rate";
      }
      return undefined;
    },
  },
  yearlyPayment: {
    description:
      "The level payment at each year's end that a present value buys, as on a loan: the present value, the years, then the rate.",
    inputs: { fewest: 3, most: 3 },
    run: ([value, years, percent]) =>
      value / growingPayments(1, years, 0, percent),
    refuse: ([, years, percent]) => {
      if (years <= 0) return "needs the years to be above zero";
      if (percent <= -100) return "needs the rate to be above −100%";
      return undefined;
    },
  },
  internalRateOfReturn: {
    description:
      "The rate at which cash flows are worth nothing: the cash flow today, then the cash flow at the end of each year in turn.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (cashFlows) =>
      findRate(
        (percent) => signOfValueAt(cashFlows, percent),
        lowestRate,
        highestRate,
      ),
    refuse: (cashFlows) => {
      if (signChanges(cashFlows) !== 1) {
        return "needs cash flows that change sign exactly once, such as an outlay and then returns";
      }
      if (
        signOfValueAt(cashFlows, lowestRate) ===
        signOfValueAt(cashFlows, highestRate)
      ) {
        return "needs a rate from −99.99% to 1,000,000% at which the cash flows are worth nothing";
      }
      return undefined;
    },
  },
  payback: {
    description:
      "The years until cash flows earn back their outlay, part-years by straight line: the cash flow today, then each year's end in turn.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (cashFlows) => paybackYears(cashFlows),
    refuse: (cashFlows) => {
      if (cashFlows[0] >= 0) {
        return "needs an outlay first: a cash flow today below zero";
      }
      if (Number.isNaN(paybackYears(cashFlows))) {
        return "needs the cash flows to earn back the outlay in the years given";
      }
      return undefined;
    },
  },
  impliedReturn: {
    description:
      "The return a price implies: the price, each year's expected payment in turn, then the growth rate forever after the last.",
    inputs: { fewest: 3, most: Number.POSITIVE_INFINITY },
    run: (inputs) => {
      const price = inputs[0];
      const payments = inputs.slice(1, -1);
      const growth = inputs[inputs.length - 1];
      // A price so high that the return is within 1e-9 of the growth rate.
      if (valueGrowingAfter(payments, growth, growth + 1e-9) <= price) {
        return growth + 1e-9;
      }
      return findRate(
        (percent) => valueGrowingAfter(payments, growth, percent) - price,
        growth + 1e-9,
        growth + highestRate,
      );
    },
    refuse: (inputs) => {
      const price = inputs[0];
      const payments = inputs.slice(1, -1);
      const growth = inputs[inputs.length - 1];
      if (
        price <= 0 ||
        payments.some((payment) => payment < 0) ||
        payments[payments.length - 1] <= 0
      ) {
        return "needs a price above zero and payments of zero or more, the last above zero";
      }
      if (growth <= -100) return "needs the growth rate to be above −100%";
      if (valueGrowingAfter(payments, growth, growth + highestRate) >= price) {
        return "needs a price that a return up to 1,000,000% above the growth rate explains";
      }
      return undefined;
    },
  },
  expectedReturn: {
    description:
      "The expected return: the riskfree rate, then each beta followed by its risk premium.",
    inputs: { fewest: 3, most: Number.POSITIVE_INFINITY },
    run: ([riskfree, ...pairs]) => {
      let total = riskfree;
      for (let index = 0; index < pairs.length; index += 2) {
        total += pairs[index] * pairs[index + 1];
      }
      return total;
    },
    refuse: (inputs) =>
      inputs.length % 2 === 0
        ? "needs each beta followed by its premium"
        : undefined,
  },
  betaWithDebt: {
    description:
      "A beta with the company's own debt: the beta without debt, the tax rate, then the debt to equity ratio as a percent.",
    inputs: { fewest: 3, most: 3 },
    run: ([beta, tax, ratio]) => beta * (1 + ((1 - tax / 100) * ratio) / 100),
    refuse: (inputs) => betaProblem(inputs),
  },
  betaWithoutDebt: {
    description:
      "A beta without the company's own debt: the beta with debt, the tax rate, then the debt to equity ratio as a percent.",
    inputs: { fewest: 3, most: 3 },
    run: ([beta, tax, ratio]) => beta / (1 + ((1 - tax / 100) * ratio) / 100),
    refuse: (inputs) => betaProblem(inputs),
  },
  band: {
    description:
      "The figure for an amount's band: the amount, each band's lowest amount then its figure, highest first, then the figure below all.",
    inputs: { fewest: 4, most: Number.POSITIVE_INFINITY },
    run: ([amount, ...table]) => bandFigure(amount, table),
    refuse: ([, ...table]) => bandsProblem(table),
  },
  spreadForDebt: {
    description:
      "The default spread that fits the interest it implies: operating income, the debt, the riskfree rate, then a table of spreads as band takes.",
    inputs: { fewest: 6, most: Number.POSITIVE_INFINITY },
    run: ([income, debt, riskfree, ...table]) =>
      consistentSpread(income, debt, riskfree, table),
    refuse: ([income, debt, riskfree, ...table]) => {
      const problem = bandsProblem(table);
      if (problem) return problem;
      const spreads = table.filter(
        (_, index) => index % 2 === 1 || index === table.length - 1,
      );
      if (
        spreads.some(
          (spread, index) => index > 0 && spread < spreads[index - 1],
        )
      ) {
        return "needs each band's spread to be at least the spread of the band above it";
      }
      if (debt < 0) return "needs the debt to be zero or more";
      if (Number.isNaN(consistentSpread(income, debt, riskfree, table))) {
        return "needs a spread that the interest it implies leaves unchanged";
      }
      return undefined;
    },
  },
  rateAtInflation: {
    description:
      "A rate moved to another inflation rate: the rate, the inflation it carries, then the inflation to carry instead.",
    inputs: { fewest: 3, most: 3 },
    run: ([percent, from, to]) =>
      (((1 + percent / 100) * (1 + to / 100)) / (1 + from / 100) - 1) * 100,
    refuse: (inputs) =>
      inputs.some((percent) => percent <= -100)
        ? "needs the rate and both inflation rates to be above −100%"
        : undefined,
  },
  chanceOfDefault: {
    description:
      "The yearly chance of default, as a percent, that a bond's yield implies with nothing recovered: the yield, then the riskfree rate.",
    inputs: { fewest: 2, most: 2 },
    run: ([bondYield, riskfree]) =>
      (bondYield - riskfree) / (1 + bondYield / 100),
    refuse: ([bondYield, riskfree]) => {
      if (bondYield < riskfree) {
        return "needs the bond's yield to be at least the riskfree rate";
      }
      if (bondYield <= -100) return "needs the bond's yield to be above −100%";
      if (riskfree <= -100) return "needs the riskfree rate to be above −100%";
      return undefined;
    },
  },
  cumulativeNormal: {
    description:
      "The chance, from 0 to 1 and not a percent, that a standard normal outcome falls below a figure, as N(d1) in Black-Scholes: the figure.",
    inputs: { fewest: 1, most: 1 },
    run: ([figure]) => normalBelow(figure),
  },
  callOptionValue: {
    description:
      "A call by Black-Scholes: asset value, exercise price, years, then the standard deviation, riskfree rate and yield as continuous percents.",
    inputs: { fewest: 6, most: 6 },
    run: (inputs) => optionValues(inputs).call,
    refuse: (inputs) => optionProblem(inputs),
  },
  putOptionValue: {
    description:
      "A put by Black-Scholes: asset value, exercise price, years, then the standard deviation, riskfree rate and yield as continuous percents.",
    inputs: { fewest: 6, most: 6 },
    run: (inputs) => optionValues(inputs).put,
    refuse: (inputs) => optionProblem(inputs),
  },
  median: {
    description:
      "The middle amount, or the average of the two middle amounts, in any order.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (amounts) => {
      const sorted = [...amounts].sort((first, second) => first - second);
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 1
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;
    },
  },
  // Added for Statistics for Finance and Fundamentals of Finance.
  standardDeviation: {
    description:
      "The sample standard deviation of the amounts, dividing by one less than their count, in the amounts' units.",
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (amounts) => {
      const { scaled, scale } = scaledDistancesFromMean(amounts);
      const spread =
        scale * Math.sqrt(sumOfProducts(scaled, scaled) / (amounts.length - 1));
      // A spread nearer zero than a float holds with all its digits, from
      // amounts that are not all the same, gives no figure.
      return spread === 0 || spread >= smallestFullFigure ? spread : Number.NaN;
    },
  },
  correlation: {
    description:
      "Pearson's correlation of pairs, from −1 to 1 and not a percent: each x, then its y, in turn.",
    inputs: { fewest: 4, most: Number.POSITIVE_INFINITY },
    run: (inputs) => {
      const { xs, ys } = pairsOf(inputs);
      // A correlation is the same in any units, so the scaled distances give
      // it as they are, however large or small the amounts. Amounts so far
      // apart that their distances are out of a float's reach give no figure.
      const fromMeanX = scaledDistancesFromMean(xs).scaled;
      const fromMeanY = scaledDistancesFromMean(ys).scaled;
      // Both spreads go under one root, which rounds once where a root of
      // each would round twice.
      const correlation =
        sumOfProducts(fromMeanX, fromMeanY) /
        Math.sqrt(
          sumOfProducts(fromMeanX, fromMeanX) *
            sumOfProducts(fromMeanY, fromMeanY),
        );
      // Rounding can carry pairs on a straight line a hair past −1 or 1.
      return Math.min(Math.max(correlation, -1), 1);
    },
    refuse: (inputs) => {
      const problem = pairsProblem(inputs);
      if (problem) return problem;
      if (allTheSame(pairsOf(inputs).ys)) {
        return "needs y values that are not all the same";
      }
      return undefined;
    },
  },
  slope: {
    description:
      "The least-squares slope of y on x, the change in y for one more x: each x, then its y, in turn.",
    inputs: { fewest: 4, most: Number.POSITIVE_INFINITY },
    run: (inputs) => {
      const { xs, ys } = pairsOf(inputs);
      const x = scaledDistancesFromMean(xs);
      const y = scaledDistancesFromMean(ys);
      const scaledSlope =
        sumOfProducts(x.scaled, y.scaled) / sumOfProducts(x.scaled, x.scaled);
      // ys all the same lie flat however far apart the xs are.
      if (scaledSlope === 0) return 0;
      // Back to the amounts' own units. A slope out of a float's reach, or
      // too near zero to keep its digits, gives no figure.
      const slope = scaledSlope * (y.scale / x.scale);
      return Math.abs(slope) >= smallestFullFigure ? slope : Number.NaN;
    },
    refuse: (inputs) => pairsProblem(inputs),
  },
  percentile: {
    description:
      "A percentile of the amounts, as Excel's PERCENTILE.INC: the amounts in turn, then the percentile, from 0 to 100.",
    inputs: { fewest: 3, most: Number.POSITIVE_INFINITY },
    run: (inputs) => {
      const ranked = inputs
        .slice(0, -1)
        .sort((first, second) => first - second);
      const percentile = inputs[inputs.length - 1];
      // The place among the ranked amounts, counted from 0, multiplied
      // before it is divided so that a whole place comes out whole.
      const place = (percentile * (ranked.length - 1)) / 100;
      const below = Math.floor(place);
      if (below >= ranked.length - 1) return ranked[ranked.length - 1];
      return (
        ranked[below] + (place - below) * (ranked[below + 1] - ranked[below])
      );
    },
    refuse: (inputs) => {
      const percentile = inputs[inputs.length - 1];
      return percentile < 0 || percentile > 100
        ? "needs the percentile to be from 0 to 100"
        : undefined;
    },
  },
  pick: {
    description:
      "The amount at a position, such as the month a Student picks: the amounts in turn, then the position, counted from 1.",
    inputs: { fewest: 3, most: Number.POSITIVE_INFINITY },
    run: (inputs) => inputs[inputs[inputs.length - 1] - 1],
    refuse: (inputs) => {
      const count = inputs.length - 1;
      const position = inputs[count];
      return Number.isInteger(position) && position >= 1 && position <= count
        ? undefined
        : `needs the position to be a whole number from 1 to ${count}, the count of amounts`;
    },
  },
  naturalLog: {
    description:
      "The natural log of an amount above zero, as a plain number and not a percent: 20 gives 2.996, 1 gives 0.",
    inputs: { fewest: 1, most: 1 },
    run: ([amount]) => Math.log(amount),
    refuse: ([amount]) =>
      amount <= 0 ? "needs an amount above zero" : undefined,
  },
} satisfies Record<string, FinanceRule>;

export type FinanceRuleName = keyof typeof rules;

export const financeRuleNames = Object.keys(rules) as FinanceRuleName[];

/** Each finance rule by name, with what it works out and how many amounts it takes. */
export const financeRules = financeRuleNames.map((name) => {
  const { description, inputs }: FinanceRule = rules[name];
  return { name, description, inputs };
});

export class FinanceRuleError extends Error {}

export function isFinanceRuleName(name: string): name is FinanceRuleName {
  return Object.hasOwn(rules, name);
}

export function runFinanceRule(name: string, inputs: readonly number[]) {
  if (!isFinanceRuleName(name)) {
    throw new FinanceRuleError(
      `There is no finance rule called "${name}". The rules are: ${financeRuleNames.join(", ")}.`,
    );
  }
  const rule: FinanceRule = rules[name];
  const { fewest, most } = rule.inputs;
  if (inputs.length < fewest || inputs.length > most) {
    const expected =
      fewest === most
        ? `${fewest}`
        : most === Number.POSITIVE_INFINITY
          ? `${fewest} or more`
          : `${fewest} to ${most}`;
    throw new FinanceRuleError(
      `${name} takes ${expected} ${expected === "1" ? "amount" : "amounts"}, not ${inputs.length}.`,
    );
  }
  if (!inputs.every(Number.isFinite)) {
    throw new FinanceRuleError(
      `${name} was given something that is not a figure.`,
    );
  }
  const refusal = rule.refuse?.(inputs);
  if (refusal) {
    throw new FinanceRuleError(`${name} ${refusal}.`);
  }
  const result = rule.run(inputs);
  if (!Number.isFinite(result)) {
    throw new FinanceRuleError(`${name} gave no figure for these amounts.`);
  }
  return result;
}

/** The lowest and highest rates, in points, a rate is looked for between. */
const lowestRate = -99.99;
const highestRate = 1_000_000;

/**
 * The present value of payments at each year's end, the first given, each
 * growing on the one before. Each payment is worth 1 − u of the one before,
 * u = (rate − growth rate) ÷ (1 + rate), worked out from the points so that
 * a rate all but equal to the growth rate keeps its digits over any years.
 */
function growingPayments(
  first: number,
  years: number,
  growth: number,
  percent: number,
) {
  const u = (percent - growth) / (100 + percent);
  const firstToday = first / (1 + percent / 100);
  if (u === 0) return firstToday * years;
  return (firstToday * -Math.expm1(years * Math.log1p(-u))) / u;
}

/**
 * What cash flows today and at each year's end are worth at a rate. A year of
 * nothing adds nothing, even where its discount is too small for a float.
 */
function valueAt(cashFlows: readonly number[], percent: number) {
  return cashFlows.reduce(
    (total, cashFlow, year) =>
      cashFlow === 0 ? total : total + cashFlow / (1 + percent / 100) ** year,
    0,
  );
}

/**
 * Whether cash flows are worth more or less than nothing at a rate. Each is
 * moved to the year of the first cash flow that is not zero (at 0% or more) or
 * of the last (below 0%), which keeps the sign and never overflows or loses
 * every cash flow to underflow, however many years there are.
 */
function signOfValueAt(cashFlows: readonly number[], percent: number) {
  const factor = 1 + percent / 100;
  let first = 0;
  while (first < cashFlows.length && cashFlows[first] === 0) first += 1;
  let last = cashFlows.length - 1;
  while (last > first && cashFlows[last] === 0) last -= 1;
  let total = 0;
  for (let year = first; year <= last; year += 1) {
    total +=
      factor >= 1
        ? cashFlows[year] / factor ** (year - first)
        : cashFlows[year] * factor ** (last - year);
  }
  return Math.sign(total);
}

/** What payments at each year's end, then the last growing forever, are worth. */
function valueGrowingAfter(
  payments: readonly number[],
  growth: number,
  percent: number,
) {
  const last = payments[payments.length - 1];
  const after =
    (last * (1 + growth / 100)) /
    (((percent - growth) / 100) * (1 + percent / 100) ** payments.length);
  return valueAt([0, ...payments], percent) + after;
}

/** How many times the cash flows change sign, leaving out zeros. */
function signChanges(cashFlows: readonly number[]) {
  const signs = cashFlows.filter((cashFlow) => cashFlow !== 0).map(Math.sign);
  return signs.filter((sign, index) => index > 0 && sign !== signs[index - 1])
    .length;
}

/**
 * The rate, in points, between low and high at which a value that changes
 * sign once between them is zero, halving the gap until it is under 1e-10.
 */
function findRate(
  value: (percent: number) => number,
  low: number,
  high: number,
) {
  const lowSign = Math.sign(value(low));
  let below = low;
  let above = high;
  for (let step = 0; step < 200 && above - below > 1e-10; step += 1) {
    const middle = (below + above) / 2;
    if (Math.sign(value(middle)) === lowSign) {
      below = middle;
    } else {
      above = middle;
    }
  }
  return (below + above) / 2;
}

/** The years until the running total of cash flows is back to zero, or NaN. */
function paybackYears(cashFlows: readonly number[]) {
  let total = cashFlows[0];
  for (let year = 1; year < cashFlows.length; year += 1) {
    if (total + cashFlows[year] >= 0) {
      return year - 1 + -total / cashFlows[year];
    }
    total += cashFlows[year];
  }
  return Number.NaN;
}

/** What is wrong with a beta's tax rate or debt to equity ratio, if anything. */
function betaProblem([, tax, ratio]: readonly number[]) {
  if (tax < 0 || tax > 100) return "needs the tax rate to be from 0% to 100%";
  if (ratio < 0) return "needs the debt to equity ratio to be zero or more";
  return undefined;
}

/**
 * The figure of the first band whose lowest amount the amount reaches, from
 * the highest band down, or the figure below every band.
 */
function bandFigure(amount: number, table: readonly number[]) {
  for (let index = 0; index < table.length - 1; index += 2) {
    if (table[index] <= amount + 1e-9) return table[index + 1];
  }
  return table[table.length - 1];
}

/** What is wrong with a table of bands, if anything. */
function bandsProblem(table: readonly number[]) {
  if (table.length % 2 === 0) {
    return "needs each band's lowest amount and its figure, then the figure below every band";
  }
  for (let index = 2; index < table.length - 1; index += 2) {
    if (table[index] >= table[index - 2]) {
      return "needs the bands' lowest amounts to fall from the first band to the last";
    }
  }
  return undefined;
}

/**
 * The spread the interest it implies leaves unchanged, the way a synthetic
 * rating is found: start at the worst spread, work out the interest and its
 * coverage, re-rate, and repeat. With spreads rising down the table the
 * spread only falls, so it settles at the worst consistent one; NaN if not.
 */
function consistentSpread(
  income: number,
  debt: number,
  riskfree: number,
  table: readonly number[],
) {
  let spread = table[table.length - 1];
  for (let round = 0; round <= table.length; round += 1) {
    const interest = (debt * (riskfree + spread)) / 100;
    const next = bandFigure(
      interest > 0 ? income / interest : Number.POSITIVE_INFINITY,
      table,
    );
    if (next === spread) return spread;
    spread = next;
  }
  return Number.NaN;
}

/**
 * The chance a standard normal outcome falls below z, by Hart's 1968
 * approximation as West (2005) gives it, out by no more than about 2e-16.
 */
function normalBelow(z: number) {
  const x = Math.abs(z);
  let tail = 0;
  if (x <= 37) {
    const e = Math.exp((-x * x) / 2);
    if (x < 7.07106781186547) {
      const top =
        (((((0.0352624965998911 * x + 0.700383064443688) * x +
          6.37396220353165) *
          x +
          33.912866078383) *
          x +
          112.079291497871) *
          x +
          221.213596169931) *
          x +
        220.206867912376;
      const bottom =
        ((((((0.0883883476483184 * x + 1.75566716318264) * x +
          16.064177579207) *
          x +
          86.7807322029461) *
          x +
          296.564248779674) *
          x +
          637.333633378831) *
          x +
          793.826512519948) *
          x +
        440.413735824752;
      tail = (e * top) / bottom;
    } else {
      tail =
        e / (x + 1 / (x + 2 / (x + 3 / (x + 4 / (x + 0.65))))) / 2.506628274631;
    }
  }
  return z > 0 ? 1 - tail : tail;
}

/**
 * A call's and a put's value by Black-Scholes, the rates in points used as
 * continuous rates. With no years or no standard deviation left, each is
 * worth what exercising it brings in today's money.
 */
function optionValues([
  value,
  exercise,
  years,
  deviation,
  riskfree,
  yearlyYield,
]: readonly number[]) {
  const assetToday = value * Math.exp((-yearlyYield / 100) * years);
  const exerciseToday = exercise * Math.exp((-riskfree / 100) * years);
  const deviationOverYears = (deviation / 100) * Math.sqrt(years);
  if (deviationOverYears === 0) {
    return {
      call: Math.max(assetToday - exerciseToday, 0),
      put: Math.max(exerciseToday - assetToday, 0),
    };
  }
  // d1 without squaring the standard deviation, which no float could hold
  // for one large enough.
  const d1 =
    (Math.log(value / exercise) + ((riskfree - yearlyYield) / 100) * years) /
      deviationOverYears +
    deviationOverYears / 2;
  const d2 = d1 - deviationOverYears;
  return {
    call: Math.max(
      assetToday * normalBelow(d1) - exerciseToday * normalBelow(d2),
      0,
    ),
    put: Math.max(
      exerciseToday * normalBelow(-d2) - assetToday * normalBelow(-d1),
      0,
    ),
  };
}

/** What is wrong with an option's amounts, if anything. */
function optionProblem([value, exercise, years, deviation]: readonly number[]) {
  if (value <= 0 || exercise <= 0) {
    return "needs the asset's value and the exercise price to be above zero";
  }
  if (years < 0) return "needs the years to be zero or more";
  if (deviation < 0) return "needs the standard deviation to be zero or more";
  return undefined;
}

/**
 * How far each amount lies from the amounts' mean, worked out twice over: the
 * mean first, then each distance from it. The amounts are measured from the
 * first of them before the mean is taken, so equal amounts lie exactly at
 * their mean and amounts far from zero but close together keep their digits.
 */
function distancesFromMean(amounts: readonly number[]) {
  const fromFirst = amounts.map((amount) => amount - amounts[0]);
  const mean =
    fromFirst.reduce((total, distance) => total + distance, 0) /
    fromFirst.length;
  return fromFirst.map((distance) => distance - mean);
}

/** The smallest figure above zero a float holds with all its digits. */
const smallestFullFigure = 2 ** -1022;

/**
 * How far each amount lies from the amounts' mean, divided by a power of two
 * near the farthest of them, and that power of two. Squares of the scaled
 * distances neither overflow nor sink below a float's full digits, however
 * large or small the amounts, where squares of the distances themselves
 * would give a spread of 0 for amounts near 1e−170. Dividing by a power of
 * two changes no digit, so ordinary amounts give the very figures the
 * distances themselves would.
 */
function scaledDistancesFromMean(amounts: readonly number[]) {
  const distances = distancesFromMean(amounts);
  const farthest = distances.reduce(
    (most, distance) => Math.max(most, Math.abs(distance)),
    0,
  );
  // The log of the largest floats rounds up to 1024, a power of two past a
  // float's reach. Distances all zero, or out of a float's reach, stay as
  // they are.
  const scale =
    farthest > 0 && farthest < Number.POSITIVE_INFINITY
      ? 2 ** Math.min(Math.floor(Math.log2(farthest)), 1023)
      : 1;
  return { scaled: distances.map((distance) => distance / scale), scale };
}

/** Each figure of one list times the figure in the same place of another, added up. */
function sumOfProducts(first: readonly number[], second: readonly number[]) {
  return first.reduce(
    (total, figure, index) => total + figure * second[index],
    0,
  );
}

/** The xs and the ys of pairs given as each x, then its y, in turn. */
function pairsOf(inputs: readonly number[]) {
  return {
    xs: inputs.filter((_, index) => index % 2 === 0),
    ys: inputs.filter((_, index) => index % 2 === 1),
  };
}

/**
 * Whether the amounts are all the same, or as good as: each within a
 * trillionth of the largest amount's size of the first. Amounts that are
 * equal on paper can come out of a chain of rules a rounding apart (0.1 + 0.2
 * against 0.3), and a line through xs that close, or a correlation of ys that
 * close, would measure only the rounding. A trillionth leaves room for the
 * rounding of a long chain of rules and is far closer than any two amounts a
 * Lesson tells apart. Tightening a rule's refusal once it has reached
 * Production is not allowed, so the margin is set wide from the start.
 */
function allTheSame(amounts: readonly number[]) {
  const size = amounts.reduce(
    (largest, amount) => Math.max(largest, Math.abs(amount)),
    0,
  );
  return amounts.every(
    (amount) => Math.abs(amount - amounts[0]) <= size * 1e-12,
  );
}

/**
 * What is wrong with pairs given as each x, then its y, if anything. With
 * every x the same there is no line through them to measure.
 */
function pairsProblem(inputs: readonly number[]) {
  if (inputs.length % 2 !== 0) return "needs each x followed by its y";
  if (allTheSame(pairsOf(inputs).xs)) {
    return "needs x values that are not all the same";
  }
  return undefined;
}
