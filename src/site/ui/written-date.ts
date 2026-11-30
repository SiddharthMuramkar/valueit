const writer = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-11-30" written out as "30 November 2026", the same on every server. */
export function writtenDate(isoDay: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) {
    throw new Error(`${isoDay} is not a day written as YYYY-MM-DD`);
  }
  return writer.format(new Date(`${isoDay}T00:00:00Z`));
}
