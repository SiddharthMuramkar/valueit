import { requireApproved } from "@/access/access";
import { lessonNumber } from "@/course/accounting-101";
import { attemptHeader } from "@/lesson-attempts/exchange";
import { goOn, isOpen } from "@/lesson-attempts/lesson-attempts";

// Finishing the Lesson makes one model call to update the Student's note.
export const maxDuration = 800;

/**
 * Go on: moves the Student to the next idea, or from the last to "What to
 * keep", which finishes the Lesson. Refused with 409 until the idea's Test
 * intuition is right, or, for an idea with none, until the Chatbot has opened
 * it. Code decides, never the Chatbot.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/accounting-101/[lesson]/go-on">,
) {
  const student = await requireApproved();
  const lesson = lessonNumber((await params).lesson);
  if (!lesson || !(await isOpen(student, lesson)))
    return new Response(null, { status: 404 });

  const wentOn = await goOn(
    student,
    lesson,
    request.headers.get(attemptHeader),
  );
  return new Response(null, { status: wentOn ? 204 : 409 });
}
