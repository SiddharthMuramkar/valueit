import { notFound, redirect } from "next/navigation";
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
    return <LessonScreen lesson={lesson} attempt={attempt} archived />;
  }
  return (
    <LessonScreen lesson={lesson} attempt={await attemptAt(student, lesson)} />
  );
}
