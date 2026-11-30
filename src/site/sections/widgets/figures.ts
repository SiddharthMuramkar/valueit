import { formatAmount, formatSigned } from "@/site/kit/sums/format";

/** A figure as the Widgets print it: "13,500", "−1,000". */
export const amount = formatAmount;

/** A change with its sign: "+9,000", "−2,000", and "±0" for no change. */
export function signed(n: number): string {
  return n === 0 ? "±0" : formatSigned(n);
}
