import { writtenDate } from "@/site/ui/written-date";

/** The day a Note was saved, written out as the site writes a day: "30 November 2026". */
export function SavedOn({ at }: { at: Date }) {
  return (
    <time dateTime={at.toISOString()}>
      {writtenDate(at.toISOString().slice(0, 10))}
    </time>
  );
}
