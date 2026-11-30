import { z } from "zod";
import { requireApproved } from "@/access/access";
import { lessonNumber } from "@/course/accounting-101";
import { attemptHeader, longestMessage } from "@/lesson-attempts/exchange";
import { isOpen } from "@/lesson-attempts/lesson-attempts";
import { takeTurn } from "@/lesson-turn/lesson-turn";
import { amountsOnScreen } from "@/widgets/amounts";

const turnRequest = z.object({
  did: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("opened") }),
    z.object({
      kind: z.literal("widget"),
      widget: z.string().min(1),
      label: z.string().trim().min(1).max(200),
    }),
    z.object({
      kind: z.literal("said"),
      words: z.string().trim().min(1).max(longestMessage),
    }),
    // Which answer only: whether it is right is the server's to say.
    z.object({
      kind: z.literal("picked"),
      answer: z.enum(["a", "b", "c", "d"]),
      // A pick from an older open tab is refused and the Lesson reopens.
      shown: z
        .object({ versionId: z.string().uuid(), question: z.number().int() })
        .optional(),
    }),
    z.object({ kind: z.literal("stuck") }),
  ]),
  amounts: amountsOnScreen.default({}),
  activeWidget: z.string().optional(),
});

/**
 * The most Vercel Pro lets one request run, in seconds, set on purpose so a
 * long turn has all the time the plan allows. Whether long turns move to
 * OpenAI's background mode is decided once the wait has been measured.
 */
export const maxDuration = 800;

/** The Lesson turn: the one route for everything that calls the Chatbot. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/accounting-101/[lesson]/turn">,
) {
  const student = await requireApproved();
  const lesson = lessonNumber((await params).lesson);
  if (!lesson || !(await isOpen(student, lesson)))
    return new Response(null, { status: 404 });

  const asked = turnRequest.safeParse(await request.json().catch(() => null));
  if (!asked.success) return new Response(null, { status: 400 });

  const { did, amounts } = asked.data;
  const outcome = await takeTurn(
    student,
    lesson,
    did,
    amounts,
    request.headers.get(attemptHeader),
    asked.data.activeWidget,
  );
  if (!outcome) return new Response(null, { status: 409 });
  if ("tryAgain" in outcome) {
    return Response.json({ tryAgain: outcome.tryAgain }, { status: 503 });
  }
  return Response.json(outcome.saved);
}
