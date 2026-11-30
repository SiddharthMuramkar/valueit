"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireApproved } from "@/access/access";
import { keepLine } from "@/notes/notes";

export async function saveLine(id: string, _previous: string, form: FormData) {
  const student = await requireApproved();
  const line = form.get("line");
  if (typeof line !== "string" || /[\r\n\u2028\u2029]/u.test(line))
    return "Use a single line.";
  if (
    !z.string().uuid().safeParse(id).success ||
    !(await keepLine(student, id, line.trim()))
  )
    notFound();
  revalidatePath(`/notes/${id}`);
  return "Line saved";
}
