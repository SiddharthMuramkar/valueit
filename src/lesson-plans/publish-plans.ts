import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { database } from "@/db/database";
import { lessonPlanPublications, lessonPlanVersions } from "@/db/schema";
import { readPlan } from "./published-plans";

/** Validate the whole deployment, then publish it in one transaction. */
export async function publishPlans(folder = "docs/lesson-plans") {
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".md"))
    .sort();
  if (!files.length) throw new Error(`${folder} holds no Lesson Plans`);
  const seen = new Set<string>();
  const db = database();
  const writes = files.flatMap((file) => {
    const location = path.join(folder, file);
    const markdown = readFileSync(location, "utf8");
    try {
      const plan = readPlan(markdown);
      const name = /^([^/]+)\/(\d{2})-[^/]+\.md$/.exec(file);
      if (!name || Number(name[2]) !== plan.lesson)
        throw new Error("The filename must name the Topic and Lesson number.");
      const topic = name[1];
      const lesson = plan.lesson;
      const key = `${topic}/${lesson}`;
      if (seen.has(key)) throw new Error(`Two Plans name ${key}.`);
      seen.add(key);
      const digest = createHash("sha256").update(markdown).digest("hex");
      return [
        db
          .insert(lessonPlanVersions)
          .values({ topic, lesson, digest, markdown })
          .onConflictDoNothing(),
        db.execute(sql`insert into ${lessonPlanPublications} (version_id, correction)
          select id, ${plan.correction ?? null} from ${lessonPlanVersions}
          where topic = ${topic} and lesson = ${lesson} and digest = ${digest}
            and id is distinct from (
              select p.version_id from ${lessonPlanPublications} p
              join ${lessonPlanVersions} v on v.id = p.version_id
              where v.topic = ${topic} and v.lesson = ${lesson}
              order by p.number desc limit 1
            )`),
      ];
    } catch (error) {
      throw new Error(
        `${location}: ${error instanceof Error ? error.message : error}`,
      );
    }
  });
  // Concurrent deployments must agree which publication preceded this one.
  await db.batch([
    db.execute(
      sql`select pg_advisory_xact_lock(hashtext('valueit-publish-plans'))`,
    ),
    ...writes,
  ]);
}

if (import.meta.main) await publishPlans();
