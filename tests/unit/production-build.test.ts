import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

test("a Production build refuses to include the stand-in for sign-in", () => {
  const build = spawnSync("pnpm", ["exec", "next", "build"], {
    encoding: "utf8",
    env: {
      ...process.env,
      VERCEL: "1",
      VERCEL_ENV: "production",
      VALUEIT_SIGN_IN: "stand-in",
    },
  });

  expect(build.status).not.toBe(0);
  expect(build.stdout + build.stderr).toContain("cannot be built on Vercel");
}, 120_000);
