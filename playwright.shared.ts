import { randomUUID } from "node:crypto";
import type { PlaywrightTestConfig } from "@playwright/test";

// One made-up owner address per run. Test workers inherit it from this process.
process.env.VALUEIT_E2E_RUN ??= randomUUID().slice(0, 8);

/** The address the stand-in build's settings name as the owner's. */
export const ownerBySetting = `owner-by-setting-${process.env.VALUEIT_E2E_RUN}@example.test`;

/**
 * What both browser-test runs share: one browser, and a fresh build of the
 * app served on this computer only, at `hostname`. Each worktree can take its
 * own port, so parallel checks on one machine do not collide.
 */
export function againstABuild(
  env: Record<string, string>,
  hostname = "127.0.0.1",
): PlaywrightTestConfig {
  const serverURL = new URL(
    `http://${hostname}:${process.env.VALUEIT_E2E_PORT ?? 3100}`,
  );
  return {
    forbidOnly: !!process.env.CI,
    use: { baseURL: serverURL.origin, browserName: "chromium" },
    webServer: {
      command: `pnpm build && pnpm start --hostname ${serverURL.hostname} --port ${serverURL.port}`,
      url: serverURL.origin,
      timeout: 120_000,
      env,
    },
  };
}
