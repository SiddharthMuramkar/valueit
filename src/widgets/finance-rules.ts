// Finance rules: the checked calculations a Widget's figures are worked out
// with, called by name. Plain arithmetic only, so they run in the browser too.
// A percent is given in points: 10 means 10%.

type FinanceRule = {
  inputs: { fewest: number; most: number };
  run: (inputs: readonly number[]) => number;
  refuse?: (inputs: readonly number[]) => string | undefined;
};

const rules = {
  add: {
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: (amounts) => amounts.reduce((total, amount) => total + amount, 0),
  },
  subtract: {
    inputs: { fewest: 2, most: Number.POSITIVE_INFINITY },
    run: ([from, ...amounts]) =>
      amounts.reduce((left, amount) => left - amount, from),
  },
  smaller: {
    inputs: { fewest: 2, most: 2 },
    run: ([first, second]) => Math.min(first, second),
  },
  percentage: {
    inputs: { fewest: 2, most: 2 },
    run: ([amount, percent]) => (amount * percent) / 100,
  },
  tax: {
    inputs: { fewest: 2, most: 2 },
    run: ([income, percent]) => (Math.max(income, 0) * percent) / 100,
  },
  presentValue: {
    inputs: { fewest: 3, most: 3 },
    run: ([payment, years, percent]) => payment / (1 + percent / 100) ** years,
    refuse: ([, years]) =>
      years < 0 ? "needs the years to be zero or more" : undefined,
  },
  presentValueOfPayments: {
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
} satisfies Record<string, FinanceRule>;

export type FinanceRuleName = keyof typeof rules;

export const financeRuleNames = Object.keys(rules) as FinanceRuleName[];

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
      `${name} takes ${expected} amounts, not ${inputs.length}.`,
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
