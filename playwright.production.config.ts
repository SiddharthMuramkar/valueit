import { defineConfig } from "@playwright/test";
import { againstABuild } from "./playwright.shared";

/**
 * The keys of a Clerk production instance that does not exist: its address,
 * under `.invalid`, can never be looked up. Signed-out requests need nothing
 * from Clerk, so a build with them serves everything these tests ask for.
 */
export const madeUpClerk = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_live_${Buffer.from("clerk.value-it.invalid$").toString("base64")}`,
  CLERK_SECRET_KEY: "sk_live_not-a-secret-only-for-the-production-build-test",
};

/**
 * The app as Vercel builds it for Production, with a made-up Clerk instance
 * and a database that is not there. Nothing these tests do may need either.
 *
 * It is served as `localhost`: Clerk hands each request on to the same
 * address, and Next.js writes `127.0.0.1` as `localhost` when it does, so an
 * app served as `127.0.0.1` would take the address for another site's.
 */
export default defineConfig({
  ...againstABuild(
    {
      VERCEL_ENV: "production",
      VALUEIT_SIGN_IN: "",
      DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:9/nothing",
      ...madeUpClerk,
    },
    "localhost",
  ),
  testDir: "./tests/production-build",
});
