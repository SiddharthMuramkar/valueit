import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import { lessonsWithPlans } from "@/lesson-plans/published-plans";

test.skipIf(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
)("a Lesson with a Plan that fails publication stays closed", async () => {
  const folder = mkdtempSync("docs/lesson-plans/test-unpublished-");
  try {
    writeFileSync(join(folder, "01-empty.md"), "");
    expect(await lessonsWithPlans(basename(folder))).toEqual(new Set());
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
