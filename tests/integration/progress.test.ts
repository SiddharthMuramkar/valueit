import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { expect, test } from "vitest";
import type { Person } from "@/access/access";
import { isOpen, lessonProgress } from "@/course/progress";
import { database } from "@/db/database";
import {
  lessonAttempts,
  lessonPlanPublications,
  lessonPlanVersions,
  people,
} from "@/db/schema";

const testWithDatabase = test.skipIf(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
);

testWithDatabase(
  "progress follows the Course's order from one made-up Topic into the next, and the owner may open any published Lesson",
  async () => {
    const run = randomUUID();
    const first = { key: `made-up-first-${run}`, lessons: ["One", "Two"] };
    const second = { key: `made-up-second-${run}`, lessons: ["One", "Two"] };
    const course = [first, second];
    const studentId = `stand-in:progress-${run}`;
    const db = database();
    try {
      // Every Lesson has a published Plan but the second Topic's last.
      const versions = await db
        .insert(lessonPlanVersions)
        .values(
          [
            { topic: first.key, lesson: 1 },
            { topic: first.key, lesson: 2 },
            { topic: second.key, lesson: 1 },
          ].map((at) => ({
            ...at,
            digest: `${at.topic}/${at.lesson}`,
            markdown: "# Made up for tests",
          })),
        )
        .returning({
          id: lessonPlanVersions.id,
          topic: lessonPlanVersions.topic,
          lesson: lessonPlanVersions.lesson,
        });
      await db
        .insert(lessonPlanPublications)
        .values(versions.map(({ id }) => ({ versionId: id })));
      const [student] = await db
        .insert(people)
        .values({
          id: studentId,
          email: `${studentId.slice(9)}@example.test`,
          name: "A made-up Student",
          access: "approved",
        })
        .returning();
      const attempt = (topic: string, lesson: number, finished: boolean) => {
        const version = versions.find(
          (each) => each.topic === topic && each.lesson === lesson,
        );
        if (!version) throw new Error(`No Plan for ${topic}/${lesson}`);
        return db.insert(lessonAttempts).values({
          studentId,
          topic,
          lesson,
          planVersionId: version.id,
          finishedAt: finished ? new Date() : null,
        });
      };
      const statesOf = async (who: Person, topic: string) =>
        (await lessonProgress(who, topic, course)).map(({ state }) => state);

      expect(await statesOf(student, first.key)).toEqual(["Next", "Closed"]);
      expect(await statesOf(student, second.key)).toEqual(["Closed", "Closed"]);
      expect(await isOpen(student, second.key, 1, course)).toBe(false);

      // The owner opens a published Lesson out of order, never one with no Plan.
      const owner = { ...student, isOwner: true };
      expect(await isOpen(owner, second.key, 1, course)).toBe(true);
      expect(await isOpen(owner, second.key, 2, course)).toBe(false);
      expect(await statesOf(owner, second.key)).toEqual(["Closed", "Closed"]);

      await attempt(first.key, 1, true);
      expect(await statesOf(student, first.key)).toEqual(["Finished", "Next"]);
      expect(await isOpen(student, second.key, 1, course)).toBe(false);

      // An attempt still under way finishes nothing.
      await attempt(first.key, 2, false);
      expect(await statesOf(student, second.key)).toEqual(["Closed", "Closed"]);

      await db
        .update(lessonAttempts)
        .set({ finishedAt: new Date() })
        .where(eq(lessonAttempts.studentId, studentId));
      expect(await statesOf(student, first.key)).toEqual([
        "Finished",
        "Finished",
      ]);
      expect(await statesOf(student, second.key)).toEqual(["Next", "Closed"]);
      expect(await isOpen(student, second.key, 1, course)).toBe(true);
      expect(await isOpen(student, second.key, 2, course)).toBe(false);
    } finally {
      // The Student's attempts go with them; each Plan's publications with it.
      await db.delete(people).where(eq(people.id, studentId));
      await db
        .delete(lessonPlanVersions)
        .where(inArray(lessonPlanVersions.topic, [first.key, second.key]));
    }
  },
);
