import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";

/**
 * Starts the Student's attempt at Lesson 1 on the made-up Lesson, before they
 * open it. The test copy holds the made-up Lesson as a published Plan version
 * of its own, and the attempt stays on it, as on any version it starts on.
 */
export async function startOnPlan(email: string, markdown: string) {
  const sql = neon(process.env.DATABASE_URL ?? "");
  const digest = createHash("sha256").update(markdown).digest("hex");
  await sql`
    INSERT INTO lesson_plan_versions (topic, lesson, digest, markdown)
    VALUES ('made-up', 1, ${digest}, ${markdown})
    ON CONFLICT DO NOTHING
  `;
  const [attempt] = await sql`
    INSERT INTO lesson_attempts (student_id, topic, lesson, plan_version_id)
    SELECT people.id, 'accounting-101', 1, version.id
    FROM people, lesson_plan_versions AS version
    WHERE people.email = ${email}
      AND version.topic = 'made-up' AND version.lesson = 1
      AND version.digest = ${digest}
    RETURNING plan_version_id
  `;
  return attempt.plan_version_id as string;
}
