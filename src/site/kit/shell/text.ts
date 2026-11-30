/** A line from words.ts with its `{name}` places filled in. */
export function fill(
  line: string,
  values: Readonly<Record<string, string>>,
): string {
  return line.replace(/\{(\w+)\}/g, (place, name: string) =>
    name in values ? values[name] : place,
  );
}

/**
 * A figure as a Student types it: "6,500", "6 500", "−1,000", "12%" or
 * "$3000". Null when it is not a number.
 */
export function readTyped(text: string): number | null {
  const plain = text
    .trim()
    .replace(/[\s,_$%  ]/g, "")
    .replace(/[−–]/g, "-");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(plain)) return null;
  const n = Number(plain);
  return Number.isFinite(n) ? n : null;
}

/** "Sample." and the rest of the sample label, to set the first word apart. */
export function splitLabel(label: string): [string, string] {
  const at = label.indexOf(". ");
  return at < 0 ? [label, ""] : [label.slice(0, at + 1), label.slice(at + 2)];
}
