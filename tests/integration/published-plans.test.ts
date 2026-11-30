import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { expect, test } from "vitest";
import { publishPlans } from "@/lesson-plans/publish-plans";
import { latestPublication } from "@/lesson-plans/published-plans";

test.skipIf(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
)(
  "deployment publishes each Plan before any Student opens it and keeps earlier versions",
  async () => {
    const topic = `made-up-${randomUUID()}`;
    const folder = mkdtempSync(path.join(tmpdir(), "valueit-plans-"));
    const file = path.join(folder, topic, "01-cart.md");
    mkdirSync(path.dirname(file));
    const original = readFileSync(
      "tests/fixtures/lesson-plans/made-up-lesson.md",
      "utf8",
    );
    const sql = neon(process.env.DATABASE_URL ?? "");
    try {
      writeFileSync(file, original);
      await publishPlans(folder);
      const first = await latestPublication(topic, 1);
      const revised = original.replace(
        "Maya's cart, idea by idea",
        "Maya's coffee cart",
      );
      writeFileSync(file, revised);
      await publishPlans(folder);
      await publishPlans(folder);
      expect((await latestPublication(topic, 1)).planVersionId).not.toBe(
        first.planVersionId,
      );
      expect(
        await sql`select markdown from lesson_plan_versions where topic = ${topic} order by published_at`,
      ).toEqual([{ markdown: original }, { markdown: revised }]);

      writeFileSync(file, "# Unreadable");
      await expect(publishPlans(folder)).rejects.toThrow(/01-cart.md.*line 1/s);
      expect(
        await sql`select id from lesson_plan_versions where topic = ${topic}`,
      ).toHaveLength(2);
    } finally {
      rmSync(folder, { recursive: true, force: true });
      await sql`delete from lesson_plan_versions where topic = ${topic}`;
    }
  },
);
