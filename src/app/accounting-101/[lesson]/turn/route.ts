import { z } from "zod";
import { requireApproved } from "@/access/access";
import { lessonNumber } from "@/course/accounting-101";
import { longestMessage } from "@/lesson-attempts/exchange";
import { isOpen } from "@/lesson-attempts/lesson-attempts";
import { takeTurn } from "@/lesson-turn/lesson-turn";
import { amountsOnScreen } from "@/widgets/amounts";

const turnRequest = z.object({
  did: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("opened") }),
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
});

/** The Lesson turn: the one route for everything that calls the Chatbot. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/accounting-101/[lesson]/turn">,
) {
  const student = await requireApproved();
  const lesson = lessonNumber((await params).lesson);
  if (!lesson || !isOpen(lesson)) return new Response(null, { status: 404 });

  const asked = turnRequest.safeParse(await request.json().catch(() => null));
  if (!asked.success) return new Response(null, { status: 400 });

  const { did, amounts } = asked.data;
  const exchange = await takeTurn(student, lesson, did, amounts);
  return exchange
    ? Response.json(exchange)
    : new Response(null, { status: 409 });
}
