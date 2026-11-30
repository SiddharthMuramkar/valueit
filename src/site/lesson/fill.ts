/** Fills each `{name}` in a content template with its value. */
export function fill(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

/** Drops a leading "Right. " or "Not this one. " the answer already shows. */
export function withoutVerdict(line: string, verdict: string): string {
  const lead = `${verdict}. `;
  return line.startsWith(lead) ? line.slice(lead.length) : line;
}
