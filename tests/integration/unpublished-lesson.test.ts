import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import { publishPlans } from "@/lesson-plans/publish-plans";
import { lessonsWithPlans } from "@/lesson-plans/published-plans";

test.skipIf(
  !process.env.DATABASE_URL &&
    process.env.VALUEIT_REQUIRE_TEST_DATABASE !== "true",
)("a Lesson with a Plan that fails publication stays closed", async () => {
  const root = mkdtempSync(join(tmpdir(), "test-unpublished-"));
  const folder = join(root, basename(root));
  mkdirSync(folder);
  try {
    writeFileSync(join(folder, "01-empty.md"), "");
    await expect(publishPlans(root)).rejects.toThrow(/01-empty.md/);
    expect(await lessonsWithPlans(basename(folder))).toEqual(new Set());
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
