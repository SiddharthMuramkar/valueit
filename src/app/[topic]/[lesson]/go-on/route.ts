import { requireApproved } from "@/access/access";
import { lessonNumber, topicCalled } from "@/course/course";
import { isOpen } from "@/course/progress";
import { attemptHeader } from "@/lesson-attempts/exchange";
import { goOn } from "@/lesson-attempts/lesson-attempts";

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
  { params }: RouteContext<"/[topic]/[lesson]/go-on">,
) {
  const named = await params;
  const topic = topicCalled(named.topic);
  // A broken link that names no Topic gets a plain 404, as on the Topic page.
  if (!topic) return new Response(null, { status: 404 });
  const student = await requireApproved();
  const lesson = lessonNumber(topic, named.lesson);
  if (!lesson || !(await isOpen(student, topic.key, lesson)))
    return new Response(null, { status: 404 });

  const wentOn = await goOn(
    student,
    topic.key,
    lesson,
    request.headers.get(attemptHeader),
  );
  return new Response(null, { status: wentOn ? 204 : 409 });
}
