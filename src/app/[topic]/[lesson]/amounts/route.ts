import { z } from "zod";
import { requireApproved } from "@/access/access";
import { lessonNumber, topicCalled } from "@/course/course";
import { isOpen } from "@/course/progress";
import { attemptHeader } from "@/lesson-attempts/exchange";
import { leaveAmounts } from "@/lesson-attempts/lesson-attempts";
import { amountsOnScreen } from "@/widgets/amounts";

const amountsRequest = z.object({ amounts: amountsOnScreen });

/**
 * Saves the amounts the Student has left on the Widgets on screen, so the
 * Lesson reopens with them. Moving an amount comes here, never to the turn.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/[topic]/[lesson]/amounts">,
) {
  const named = await params;
  const topic = topicCalled(named.topic);
  // A broken link that names no Topic gets a plain 404, as on the Topic page.
  if (!topic) return new Response(null, { status: 404 });
  const student = await requireApproved();
  const lesson = lessonNumber(topic, named.lesson);
  if (!lesson || !(await isOpen(student, topic.key, lesson)))
    return new Response(null, { status: 404 });

  const sent = amountsRequest.safeParse(await request.json().catch(() => null));
  if (!sent.success) return new Response(null, { status: 400 });

  await leaveAmounts(
    student,
    topic.key,
    lesson,
    sent.data.amounts,
    request.headers.get(attemptHeader),
  );
  return new Response(null, { status: 204 });
}
