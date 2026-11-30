"use server";

import { notFound, redirect } from "next/navigation";
import { requireApproved } from "@/access/access";
import { lessonNumber, topicCalled } from "@/course/course";
import { isOpen } from "@/course/progress";
import { takeAgain } from "@/lesson-attempts/lesson-attempts";

export async function takeLessonAgain(
  topicKey: string,
  lesson: number,
  finishedNumber: number,
) {
  const student = await requireApproved();
  const topic = topicCalled(topicKey);
  if (
    !topic ||
    !lessonNumber(topic, String(lesson)) ||
    !(await isOpen(student, topic.key, lesson))
  )
    notFound();
  await takeAgain(student, topic.key, lesson, finishedNumber);
  redirect(`/${topic.key}/${lesson}`);
}
