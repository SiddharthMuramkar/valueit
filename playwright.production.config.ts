import { defineConfig } from "@playwright/test";
import { againstABuild } from "./playwright.shared";

/**
 * The app as Vercel builds it for Production, with made-up Google settings and
 * a database that is not there. Nothing these tests do may need either.
 */
export default defineConfig({
  ...againstABuild({
    VERCEL_ENV: "production",
    VALUEIT_SIGN_IN: "",
    DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:9/nothing",
    BETTER_AUTH_SECRET: "not-a-secret-only-for-the-production-build-test",
    GOOGLE_CLIENT_ID: "made-up-client.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "not-a-secret-only-for-the-production-build-test",
  }),
  testDir: "./tests/production-build",
});
