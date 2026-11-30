import { notFound, redirect } from "next/navigation";
import { requireApproved } from "@/access/access";
import { accounting101, lessonNumber } from "@/course/accounting-101";
import { attemptAt, isOpen } from "@/lesson-attempts/lesson-attempts";
import { LessonScreen } from "@/lesson-screen/lesson-screen";

export default async function LessonPage({
  params,
}: PageProps<"/accounting-101/[lesson]">) {
  const student = await requireApproved();
  const lesson = lessonNumber((await params).lesson);
  if (!lesson) notFound();
  // A closed Lesson stays closed to its direct address.
  if (!isOpen(lesson)) redirect(`/${accounting101.slug}`);

  return (
    <LessonScreen lesson={lesson} attempt={await attemptAt(student, lesson)} />
  );
}
