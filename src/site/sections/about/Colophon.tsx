import { about } from "@/site/content/about";
import { status } from "@/site/content/status";
import { RuledRows } from "@/site/ui/RuledRows";
import { writtenDate } from "@/site/ui/written-date";
import { lessonPlansWritten } from "./lesson-plans-written";

type Props = { className?: string };

/** Four ruled rows on canvas, each figure on one right edge. */
export function Colophon({ className }: Props) {
  const date = writtenDate(status.asOf);
  return (
    <RuledRows
      className={className}
      ruleAbove
      ruleBelow
      rows={[
        {
          key: "plans",
          label: about.colophon.plansWritten,
          value: String(lessonPlansWritten()),
        },
        {
          key: "open",
          label: about.colophon.lessonsOpen,
          value: String(status.lessonsOpen.length),
        },
        {
          key: "students",
          label: about.colophon.students,
          value: about.studentsSoFar,
        },
        {
          key: "as-of",
          label: about.colophon.asOf,
          value: <time dateTime={status.asOf}>{date}</time>,
        },
      ]}
    />
  );
}
