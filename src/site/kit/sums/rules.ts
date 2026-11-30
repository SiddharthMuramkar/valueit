import { type FinanceRuleName, runFinanceRule } from "@/widgets/finance-rules";

/**
 * A finance rule by name, the same checked calculation a Lesson's Widget
 * uses, so the public samples and the Lessons cannot disagree on arithmetic.
 */
export function rule(name: FinanceRuleName, ...inputs: number[]): number {
  return runFinanceRule(name, inputs);
}
