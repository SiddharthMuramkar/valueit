import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

const google = {
  BETTER_AUTH_SECRET: "made-up",
  GOOGLE_CLIENT_ID: "made-up",
  GOOGLE_CLIENT_SECRET: "made-up",
};

/** Runs the first step of Vercel's build command with these settings and no others. */
function buildStep(env: Record<string, string>) {
  return spawnSync("node", ["scripts/require-sign-in-settings.mjs"], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", NODE_ENV: "production", ...env },
  });
}

test("a Production build stops before changing tables when Google sign-in is not set up", () => {
  const { BETTER_AUTH_SECRET, ...withoutSecret } = google;
  const step = buildStep({ VERCEL_ENV: "production", ...withoutSecret });

  expect(step.status).not.toBe(0);
  expect(step.stderr).toContain("BETTER_AUTH_SECRET");
});

test("a Production build goes ahead once Google sign-in is set up", () => {
  expect(buildStep({ VERCEL_ENV: "production", ...google }).status).toBe(0);
});

test("other builds need no Google settings", () => {
  expect(buildStep({}).status).toBe(0);
});
