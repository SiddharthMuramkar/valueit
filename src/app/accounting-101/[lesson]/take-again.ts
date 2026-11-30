"use server";

import { notFound, redirect } from "next/navigation";
import { requireApproved } from "@/access/access";
import { accounting101, lessonNumber } from "@/course/accounting-101";
import { isOpen, takeAgain } from "@/lesson-attempts/lesson-attempts";

export async function takeLessonAgain(lesson: number, finishedNumber: number) {
  const student = await requireApproved();
  if (!lessonNumber(String(lesson)) || !(await isOpen(student, lesson)))
    notFound();
  await takeAgain(student, lesson, finishedNumber);
  redirect(`/${accounting101.slug}/${lesson}`);
}
