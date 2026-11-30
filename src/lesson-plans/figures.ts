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
// written to: within half a unit of its last written decimal, so a figure
// wrong at those decimals fails. A worked figure on a half may be written
// either way, so 1.005 as 1.01 or 1.00 and −2.5 as −3 or −2. Rounding the
// worked figure and comparing refused 1.01 and −3, because binary floating
// point holds 1.005 just below it and Math.round takes −2.5 up to −2.
//
// The only allowance beyond the half unit is two Number.EPSILONs times the
// larger of the two figures: two to four units in its last binary place.
// That is what floating point needs and no more. Each figure, held as a
// double, may be half a unit in that place from the decimal it stands for,
// and this comparison rounds as well. Beside a figure written to 14
// significant figures or fewer the allowance is far less than a unit of its
// last decimal, so one unit off always fails; only from 15, near the
// precision of a double, can it pass.
//
// Stored Plan versions are read again with the current reader. Every figure
// the rounding check passed still passes, as a unit test sweeps, except one
// written to nine or more decimals that its 1e-9 slack let through although
// it was wrong at them. No stored Plan writes so many, so every one still
// reads.
export function agreesAtDecimalsWritten(
  worked: number,
  { value, decimals }: Pick<Figure, "value" | "decimals">,
) {
  const halfUnit = 0.5 / 10 ** decimals;
  const allowance =
    2 * Number.EPSILON * Math.max(Math.abs(worked), Math.abs(value));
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
