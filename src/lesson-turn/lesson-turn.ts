// The Lesson turn. Everything that calls the Chatbot comes through here: the
// server puts together what the model needs, asks for the reply, and saves the
// exchange once the turn has ended.

import type { Person } from "@/access/access";
import { aiServices } from "@/ai-services/ai-services";
import type { Exchange, StudentDid } from "@/lesson-attempts/exchange";
import {
  attemptAt,
  hasOpenedIdea,
  saveExchange,
} from "@/lesson-attempts/lesson-attempts";
import { passagesForIdea } from "@/lesson-plans/published-plans";
import { searchesFor } from "./looking-up";
import { standingRules } from "./standing-rules";

/**
 * Takes one turn of the Student's attempt at a Lesson, and returns the saved
 * exchange. Returns nothing when what the Student did cannot start a turn now:
 * the Chatbot opens an idea once and speaks first, and two turns at once
 * cannot both end.
 */
export async function takeTurn(
  student: Person,
  lesson: number,
  did: StudentDid,
): Promise<Exchange | undefined> {
  const attempt = await attemptAt(student, lesson);
  if ((did.kind === "opened") === hasOpenedIdea(attempt)) return undefined;

  const reply = await aiServices().teach({
    standingRules: standingRules(),
    plan: attempt.planAsWritten,
    idea: {
      number: attempt.idea.number,
      of: attempt.plan.ideas.length,
      title: attempt.idea.title,
    },
    passages: await passagesForIdea(attempt, attempt.idea.number),
    conversation: attempt.conversation,
    did,
    search: searchesFor(attempt),
  });
  return saveExchange(attempt, did, reply);
}
