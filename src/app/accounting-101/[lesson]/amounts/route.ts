import { z } from "zod";
import { requireApproved } from "@/access/access";
import { lessonNumber } from "@/course/accounting-101";
import { attemptHeader } from "@/lesson-attempts/exchange";
import { isOpen, leaveAmounts } from "@/lesson-attempts/lesson-attempts";
import { amountsOnScreen } from "@/widgets/amounts";

const amountsRequest = z.object({ amounts: amountsOnScreen });

/**
 * Saves the amounts the Student has left on the Widgets on screen, so the
 * Lesson reopens with them. Moving an amount comes here, never to the turn.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/accounting-101/[lesson]/amounts">,
) {
  const student = await requireApproved();
  const lesson = lessonNumber((await params).lesson);
  if (!lesson || !(await isOpen(student, lesson)))
    return new Response(null, { status: 404 });

  const sent = amountsRequest.safeParse(await request.json().catch(() => null));
  if (!sent.success) return new Response(null, { status: 400 });

  await leaveAmounts(
    student,
    lesson,
    sent.data.amounts,
    request.headers.get(attemptHeader),
  );
  return new Response(null, { status: 204 });
}
