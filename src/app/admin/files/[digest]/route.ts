import { requireOwner } from "@/access/access";
import {
  FileRefused,
  findSourceFile,
  readSourceFile,
} from "@/course-material/source-files";

/**
 * A source file from the private bucket, for the owner to check a passage
 * against. Owner only. Bytes that do not match their digest are refused.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/admin/files/[digest]">,
) {
  await requireOwner();
  const file = await findSourceFile((await params).digest);
  if (!file) return new Response(null, { status: 404 });

  try {
    return new Response(await readSourceFile(file), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof FileRefused)) throw error;
    return new Response(error.message, { status: 409 });
  }
}
