import { requireApproved } from "@/access/access";
import { noteRequest, saveNote } from "@/notes/notes";

export async function POST(request: Request) {
  const student = await requireApproved();
  const input = noteRequest.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const saved = await saveNote(student, input.data);
  return saved
    ? Response.json(saved, { status: 201 })
    : new Response(null, { status: 404 });
}
