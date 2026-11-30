"use server";

import { revalidatePath } from "next/cache";
import { approve, remove } from "@/access/access";

export async function approvePerson(formData: FormData) {
  await approve(String(formData.get("personId")));
  revalidatePath("/admin");
}

export async function removePerson(formData: FormData) {
  await remove(String(formData.get("personId")));
  revalidatePath("/admin");
}
