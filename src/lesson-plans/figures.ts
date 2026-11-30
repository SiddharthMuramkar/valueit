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
