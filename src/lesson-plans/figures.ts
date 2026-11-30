// A figure as a Plan writes it: 5,000, −6,000, 840.28 or 25%.
export const figurePattern = String.raw`[−-]?\d[\d,]*(?:\.\d+)?%?`;

export type Figure = { value: number; decimals: number; percent: boolean };

export function readFigure(written: string): Figure | undefined {
  const match = /^([−-])?(\d[\d,]*)(?:\.(\d+))?(%)?$/.exec(written.trim());
  if (!match) return undefined;
  const [, minus, whole, fraction, percent] = match;
  const value = Number(`${whole.replaceAll(",", "")}.${fraction ?? "0"}`);
  return {
    value: minus ? -value : value,
    decimals: fraction?.length ?? 0,
    percent: percent === "%",
  };
}

export function roundTo(value: number, decimals: number) {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

// Whether a figure a Plan states is the worked figure at the decimals it is
// written to: within half a unit of its last written decimal. A worked figure
// on a half may be written either way, so 1.005 as 1.01 or 1.00 and −2.5 as
// −3 or −2. Rounding the worked figure and comparing refused 1.01 and −3,
// because binary floating point holds 1.005 just below it and Math.round
// takes −2.5 up to −2. The allowance on top is for floating point alone: the
// 1e-9 the check has always allowed, and a million-millionth of the larger
// figure.
//
// Stored Plan versions are read again with the current reader, so this check
// only ever accepts more correct Plans than the rounding one did: every figure
// that passed it is within half a unit and that allowance. Every Plan stored
// today still reads.
export function agreesAtDecimalsWritten(
  worked: number,
  { value, decimals }: Pick<Figure, "value" | "decimals">,
) {
  const halfUnit = 0.5 / 10 ** decimals;
  const allowance = 1e-9 + 1e-12 * Math.max(Math.abs(worked), Math.abs(value));
  return Math.abs(worked - value) <= halfUnit + allowance;
}

// Writes a figure the way a Plan does, with a true minus sign. Without
// decimals it keeps whatever the figure has.
export function writeFigure(
  value: number,
  { decimals, percent = false }: { decimals?: number; percent?: boolean } = {},
) {
  const shown = decimals === undefined ? value : roundTo(value, decimals);
  const digits = Math.abs(shown).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${shown < 0 ? "−" : ""}${digits}${percent ? "%" : ""}`;
}
