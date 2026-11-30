import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, vi } from "vitest";
import { currentMaterial } from "@/course-material/passages";
import { publishPlans } from "@/lesson-plans/publish-plans";
import {
  latestPublication,
  lessonsWithPlans,
  lessonsWithPlansIn,
} from "@/lesson-plans/published-plans";
import { testCopy } from "../made-up-accounts";
import {
  putMadeUpMaterialInPlace,
  removeMadeUpTopic,
} from "../made-up-material";

const testWithDatabase = test.skipIf(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
);

testWithDatabase(
  "deployment publishes each Plan before any Student opens it and keeps earlier versions",
  async () => {
    const sql = await testCopy(process.env.DATABASE_URL ?? "");
    const topic = `made-up-${randomUUID()}`;
    const folder = mkdtempSync(path.join(tmpdir(), "valueit-plans-"));
    const file = path.join(folder, topic, "01-cart.md");
    mkdirSync(path.dirname(file));
    const original = readFileSync(
      "tests/fixtures/lesson-plans/made-up-lesson.md",
      "utf8",
    );
    try {
      await putMadeUpMaterialInPlace(process.env.DATABASE_URL ?? "", topic);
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

      const misnamed = path.join(folder, topic, "1-cart.md");
      renameSync(file, misnamed);
      await expect(publishPlans(folder)).rejects.toThrow(
        /1-cart.md.*filename/i,
      );
      renameSync(misnamed, file);
      writeFileSync(file, "# Unreadable");
      await expect(publishPlans(folder)).rejects.toThrow(/01-cart.md.*line 1/s);
      expect(
        await sql`select id from lesson_plan_versions where topic = ${topic}`,
      ).toHaveLength(2);
    } finally {
      rmSync(folder, { recursive: true, force: true });
      await sql`delete from lesson_plan_versions where topic = ${topic}`;
      await removeMadeUpTopic(process.env.DATABASE_URL ?? "", topic);
    }
  },
);

testWithDatabase(
  "the first deployment checks the Plan and keeps its Lesson closed until material is imported and the Plan is published",
  async () => {
    const url = process.env.DATABASE_URL ?? "";
    const sql = await testCopy(url);
    const topic = `first-import-${randomUUID()}`;
    const folder = mkdtempSync(path.join(tmpdir(), "valueit-first-import-"));
    const file = path.join(folder, topic, "01-cart.md");
    mkdirSync(path.dirname(file));
    const plan = readFileSync(
      "tests/fixtures/lesson-plans/made-up-lesson.md",
      "utf8",
    );
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      writeFileSync(
        file,
        plan.replace(
          "Bank gets 3,000; Maya gets 0",
          "Bank gets 1,000; Maya gets 0",
        ),
      );
      await expect(publishPlans(folder)).rejects.toThrow(
        /01-cart\.md.*finance rules/s,
      );
      writeFileSync(file, plan);
      await publishPlans(folder);
      expect(warning).toHaveBeenCalledWith(
        expect.stringContaining(
          `Deferred ${file}: no course material has been imported`,
        ),
      );
      expect(await lessonsWithPlans(topic)).toEqual(new Set());
      expect(
        await sql`select id from lesson_plan_versions where topic = ${topic}`,
      ).toHaveLength(0);

      await putMadeUpMaterialInPlace(url, topic);
      expect(await lessonsWithPlans(topic)).toEqual(new Set());
      await publishPlans(folder);
      expect(await lessonsWithPlans(topic)).toEqual(new Set([1]));
      // Asked across Topics, as the Course's order asks, it says the same.
      expect(await lessonsWithPlansIn([topic, `not-${topic}`])).toEqual([
        { topic, lesson: 1 },
      ]);
      const { planVersionId } = await latestPublication(topic, 1);
      expect(
        await sql`select material_version_id from lesson_plan_versions where id = ${planVersionId}`,
      ).toEqual([{ material_version_id: await currentMaterial(topic) }]);
    } finally {
      warning.mockRestore();
      rmSync(folder, { recursive: true, force: true });
      await sql`delete from lesson_plan_versions where topic = ${topic}`;
      await removeMadeUpTopic(process.env.DATABASE_URL ?? "", topic);
    }
  },
);

testWithDatabase(
  "a missing passage in one Lesson rejects the whole deployment and identifies that Plan",
  async () => {
    const url = process.env.DATABASE_URL ?? "";
    const sql = await testCopy(url);
    const topic = `partial-material-${randomUUID()}`;
    const folder = mkdtempSync(
      path.join(tmpdir(), "valueit-partial-material-"),
    );
    const file = path.join(folder, topic, "01-cart.md");
    mkdirSync(path.dirname(file));
    const plan = readFileSync(
      "tests/fixtures/lesson-plans/made-up-lesson.md",
      "utf8",
    );
    try {
      await putMadeUpMaterialInPlace(url, topic);
      writeFileSync(file, plan);
      writeFileSync(
        path.join(folder, topic, "02-more.md"),
        plan
          .replace("Lesson 1:", "Lesson 2:")
          .replace("foundations/s2/two-ways-to-fund", "made-up/s2/missing"),
      );
      await expect(publishPlans(folder)).rejects.toThrow(
        /02-more\.md.*made-up\/s2\/missing.*does not hold/s,
      );
      expect(await lessonsWithPlans(topic)).toEqual(new Set());
      expect(
        await sql`select id from lesson_plan_versions where topic = ${topic}`,
      ).toHaveLength(0);
    } finally {
      rmSync(folder, { recursive: true, force: true });
      await sql`delete from lesson_plan_versions where topic = ${topic}`;
      await removeMadeUpTopic(process.env.DATABASE_URL ?? "", topic);
    }
  },
);
