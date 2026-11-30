import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

const clerk = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_made-up",
  CLERK_SECRET_KEY: "sk_live_made-up",
};

/** Runs the first step of Vercel's build command with these settings and no others. */
function buildStep(env: Record<string, string>) {
  return spawnSync("node", ["scripts/require-sign-in-settings.mjs"], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", NODE_ENV: "production", ...env },
  });
}

test("a Production build stops before changing tables when Clerk is not connected", () => {
  const { CLERK_SECRET_KEY, ...withoutSecret } = clerk;
  const step = buildStep({ VERCEL_ENV: "production", ...withoutSecret });

  expect(step.status).not.toBe(0);
  expect(step.stderr).toContain("CLERK_SECRET_KEY");
});

test("a Production build stops on the keys of Clerk's development instance", () => {
  const step = buildStep({
    VERCEL_ENV: "production",
    ...clerk,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_made-up",
  });

  expect(step.status).not.toBe(0);
  expect(step.stderr).toContain("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
});

test("a Production build goes ahead with Clerk's production keys", () => {
  expect(buildStep({ VERCEL_ENV: "production", ...clerk }).status).toBe(0);
});

test("other builds need no Clerk keys", () => {
  expect(buildStep({}).status).toBe(0);
});
