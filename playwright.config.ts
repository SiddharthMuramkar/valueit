import { defineConfig } from "@playwright/test";
import { againstABuild, ownerBySetting } from "./playwright.shared";

/** The app as tests and local work use it: against the test copy, entered as made-up accounts. */
export default defineConfig({
  ...againstABuild({
    VALUEIT_SIGN_IN: "stand-in",
    VALUEIT_OWNER_EMAIL: ownerBySetting,
    // The scripted stand-in for the AI services, and no keys: no test can pay for a call.
    VALUEIT_AI_SERVICES: "stand-in",
    OPENAI_API_KEY: "",
    VOYAGE_API_KEY: "",
    // A folder on this computer in place of the private bucket.
    VALUEIT_FILE_STORAGE: "stand-in",
  }),
  projects: [
    { name: "Chromium" },
    {
      name: "WebKit",
      use: { browserName: "webkit" },
      testMatch: "**/lesson-screen.spec.ts",
    },
  ],
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
});
