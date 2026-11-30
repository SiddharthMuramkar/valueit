"use server";

import { revalidatePath } from "next/cache";
import { approve, remove, requireOwner } from "@/access/access";
import { importMaterial } from "@/course-material/import";
import { addSourceFile, findSourceFile } from "@/course-material/source-files";

export async function approvePerson(formData: FormData) {
  await approve(String(formData.get("personId")));
  revalidatePath("/admin");
}

export async function removePerson(formData: FormData) {
  await remove(String(formData.get("personId")));
  revalidatePath("/admin");
}

/** Adds a source file to the private bucket and the private list. Owner only. */
export async function addFile(formData: FormData) {
  await requireOwner();
  const file = formData.get("file");
  const origin = String(formData.get("origin") ?? "").trim();
  if (!(file instanceof File) || file.size === 0 || !origin) return;
  await addSourceFile({
    name: file.name,
    origin,
    bytes: new Uint8Array(await file.arrayBuffer()),
  });
  revalidatePath("/admin");
}

/**
 * Imports a passage list, inside this deployment and with its own keys. Owner
 * only. Its outcome is kept, for the admin page to show.
 */
export async function startImport(formData: FormData) {
  await requireOwner();
  const listFile = await findSourceFile(String(formData.get("digest")));
  if (!listFile) return;
  await importMaterial(listFile);
  revalidatePath("/admin");
}
