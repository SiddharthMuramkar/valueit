import type { ControlDef } from "../types";

/** The nearest value the control can take: inside its range, on a step. */
export function snap(value: number, control: ControlDef): number {
  const { min, max, step } = control;
  if (!Number.isFinite(value)) return control.start;
  const steps = Math.round((Math.min(Math.max(value, min), max) - min) / step);
  const snapped = Math.min(min + steps * step, max);
  // Steps such as 0.5 or 0.1 leave float dust; keep the step's own decimals.
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number(snapped.toFixed(decimals));
}
