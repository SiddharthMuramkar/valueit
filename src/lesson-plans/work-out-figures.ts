// Works out a Widget brief's figures the way its Plan says: each amount fixed,
// set by the Student, or worked out by a finance rule called by name.

import { FinanceRuleError, runFinanceRule } from "../widgets/finance-rules";
import { writeFigure } from "./figures";
import type { WidgetBrief } from "./read-lesson-plan";

export class WorkingError extends Error {
  constructor(
    message: string,
    readonly amount?: string,
  ) {
    super(message);
  }
}

// Amounts are matched the way a reader would: "the bank loan" is "Bank loan".
export function nameKey(name: string) {
  return name
    .trim()
    .replaceAll("’", "'")
    .toLowerCase()
    .replace(/^(the|a|an)\s+/, "");
}

type AmountControl = Extract<
  WidgetBrief["controls"][number],
  { kind: "amount" }
>;

export function fitsRange(control: AmountControl, value: number) {
  const steps = (value - control.from) / control.step;
  return (
    value >= control.from &&
    value <= control.to &&
    Math.abs(steps - Math.round(steps)) < 1e-9
  );
}

export function figureOf(control: AmountControl, value: number) {
  return writeFigure(value, { percent: control.percent });
}

export function rangeOf(control: AmountControl) {
  const figure = (value: number) => figureOf(control, value);
  return `from ${figure(control.from)} to ${figure(control.to)} in steps of ${figure(control.step)}`;
}

export function evaluate(
  brief: WidgetBrief,
  set: Record<string, number>,
): Map<string, number> {
  const values = new Map<string, number>();
  const controls = new Map(
    brief.controls.map((control) => [nameKey(control.name), control]),
  );

  for (const [name, value] of Object.entries(set)) {
    const control = controls.get(nameKey(name));
    if (control?.kind !== "amount") {
      throw new WorkingError(
        `${brief.id} has nothing the Student can change called "${name}".`,
      );
    }
    if (!fitsRange(control, value)) {
      throw new WorkingError(
        `${control.name} can only be set ${rangeOf(control)}, not to ${figureOf(control, value)}.`,
      );
    }
    values.set(nameKey(name), value);
  }
  for (const control of brief.controls) {
    const key = nameKey(control.name);
    if (
      control.kind === "amount" &&
      !values.has(key) &&
      control.startsAt !== undefined
    ) {
      values.set(key, control.startsAt);
    }
  }

  for (const amount of brief.amounts) {
    if (amount.kind === "fixed") {
      values.set(nameKey(amount.name), amount.value);
      continue;
    }
    const inputs = amount.from.map((input) => {
      if (typeof input === "number") return input;
      const value = values.get(nameKey(input));
      if (value === undefined) {
        const control = controls.get(nameKey(input));
        throw new WorkingError(
          control
            ? `${control.name} has no starting amount, so the setting must set it.`
            : `"${input}" is not an amount of ${brief.id}.`,
          amount.name,
        );
      }
      return value;
    });
    try {
      values.set(nameKey(amount.name), runFinanceRule(amount.rule, inputs));
    } catch (error) {
      if (error instanceof FinanceRuleError) {
        throw new WorkingError(error.message, amount.name);
      }
      throw error;
    }
  }
  return values;
}

// Every figure the brief's Widget shows, by name, for the amounts set; any
// amount not set stays where it starts.
export function workOutFigures(
  brief: WidgetBrief,
  set: Record<string, number> = {},
): Record<string, number> {
  const values = evaluate(brief, set);
  const names = [...brief.controls, ...brief.amounts].map(({ name }) => name);
  return Object.fromEntries(
    names.flatMap((name) => {
      const value = values.get(nameKey(name));
      return value === undefined ? [] : [[name, value]];
    }),
  );
}
