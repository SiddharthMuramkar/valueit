import { notFound, redirect } from "next/navigation";
import { requireApproved } from "@/access/access";
import { lessonNumber, topicCalled } from "@/course/course";
import { isOpen } from "@/course/progress";
import { attemptAt, findAttempt } from "@/lesson-attempts/lesson-attempts";
import { LessonScreen } from "@/lesson-screen/lesson-screen";

export default async function LessonPage({
  params,
  searchParams,
}: PageProps<"/[topic]/[lesson]">) {
  const named = await params;
  const topic = topicCalled(named.topic);
  // A broken link that names no Topic gets the public 404, as on the Topic page.
  if (!topic) notFound();
  const student = await requireApproved();
  const lesson = lessonNumber(topic, named.lesson);
  if (!lesson) notFound();
  // A closed Lesson stays closed to its direct address.
  if (!(await isOpen(student, topic.key, lesson))) redirect(`/${topic.key}`);

  const selected = (await searchParams).attempt;
  if (selected !== undefined) {
    if (typeof selected !== "string" || !/^[1-9]\d{0,8}$/.test(selected))
      notFound();
    const attempt = await findAttempt(
      student,
      topic.key,
      lesson,
      Number(selected),
    );
    if (!attempt?.finished) notFound();
    return <LessonScreen lesson={lesson} attempt={attempt} archived />;
  }
  return (
    <LessonScreen
      lesson={lesson}
      attempt={await attemptAt(student, topic.key, lesson)}
    />
  );
}
