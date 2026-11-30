import { publishPlans } from "../../src/lesson-plans/publish-plans";
import { resetMadeUpAccounts } from "../made-up-accounts";

export default async function globalSetup() {
  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl) {
    await resetMadeUpAccounts(databaseUrl);
    await publishPlans();
  } else if (process.env.VALUEIT_REQUIRE_TEST_DATABASE === "true") {
    throw new Error("DATABASE_URL is required for the browser tests");
  }
}
