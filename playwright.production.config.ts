import { defineConfig } from "@playwright/test";
import { againstABuild } from "./playwright.shared";

/** The app as Vercel builds it for Production, with a sign-in service that is not there. */
export default defineConfig({
  ...againstABuild({
    VERCEL_ENV: "production",
    VALUEIT_SIGN_IN: "",
    NEON_AUTH_BASE_URL: "http://127.0.0.1:9/auth",
    NEON_AUTH_COOKIE_SECRET: "not-a-secret-only-for-the-production-build-test",
  }),
  testDir: "./tests/production-build",
});
