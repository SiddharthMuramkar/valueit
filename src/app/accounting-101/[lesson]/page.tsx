import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { requireApproved } from "@/access/access";
import { accounting101, lessonNumber } from "@/course/accounting-101";
import {
  attemptAt,
  findAttempt,
  isOpen,
} from "@/lesson-attempts/lesson-attempts";
import { LessonScreen } from "@/lesson-screen/lesson-screen";

export default async function LessonPage({
  params,
  searchParams,
}: PageProps<"/accounting-101/[lesson]">) {
  const student = await requireApproved();
  const lesson = lessonNumber((await params).lesson);
  if (!lesson) notFound();
  // A closed Lesson stays closed to its direct address.
  if (!(await isOpen(student, lesson))) redirect(`/${accounting101.slug}`);

  const selected = (await searchParams).attempt;
  if (selected !== undefined) {
    if (typeof selected !== "string" || !/^[1-9]\d{0,8}$/.test(selected))
      notFound();
    const attempt = await findAttempt(student, lesson, Number(selected));
    if (!attempt?.finished) notFound();
    return (
      <OnSlate>
        <LessonScreen lesson={lesson} attempt={attempt} archived />
      </OnSlate>
    );
  }
  return (
    <OnSlate>
      <LessonScreen
        lesson={lesson}
        attempt={await attemptAt(student, lesson)}
      />
    </OnSlate>
  );
}

/**
 * The live Lesson keeps Slate and its royal blue until it takes Ledger's
 * colours: src/styles/theme.css pins the page while this marker is on it.
 * It draws no box of its own.
 */
function OnSlate({ children }: { children: ReactNode }) {
  return (
    <div data-theme-pin="dark" className="contents">
      {children}
    </div>
  );
}
