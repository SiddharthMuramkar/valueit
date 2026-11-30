import type { ControlDef, Unit } from "../types";
import { words } from "../words";

const minus = "−";

/**
 * An amount as every Widget writes it: grouped in thousands with commas,
 * whatever the browser's language, so the server and the browser agree; a
 * true minus sign below zero; cents only when there are some. No currency
 * sign yet: this is the one place to add one.
 */
export function formatAmount(n: number): string {
  const cents = Math.round(Math.abs(n) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const decimals = fraction ? `.${String(fraction).padStart(2, "0")}` : "";
  return `${n < 0 && cents > 0 ? minus : ""}${grouped}${decimals}`;
}

/** The word after an amount of this unit, if it takes one. */
export function unitWord(unit: Unit, n: number): string {
  return unit === "dollars" ? "" : words.units[unit](n);
}

/** An amount with its unit: "11,000", "12 Lessons", "5 minutes". */
export function formatIn(unit: Unit, n: number): string {
  const word = unitWord(unit, n);
  return word ? `${formatAmount(n)} ${word}` : formatAmount(n);
}

/** A control's value as its output shows it. */
export function formatControl(control: ControlDef, value: number): string {
  if (control.options) return control.options[value === 1 ? 1 : 0];
  return control.percent ? `${formatAmount(value)}%` : formatAmount(value);
}

/** A change written with its sign, for a step of a bridge: "+12,500". */
export function formatSigned(n: number): string {
  return n > 0 ? `+${formatAmount(n)}` : formatAmount(n);
}
