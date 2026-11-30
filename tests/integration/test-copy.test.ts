import { neon } from "@neondatabase/serverless";
import { expect, test } from "vitest";

const databaseUrl = process.env.DATABASE_URL;
const requireTestDatabase =
  process.env.VALUEIT_REQUIRE_TEST_DATABASE === "true";

test.skipIf(!databaseUrl && !requireTestDatabase)(
  "the pooled test copy contains the fictional Student",
  async () => {
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required for the test-copy check");
    }

    let connection: URL;
    try {
      connection = new URL(databaseUrl);
    } catch {
      throw new Error("DATABASE_URL must be a pooled Neon connection");
    }
    if (!connection.hostname.includes("-pooler.")) {
      throw new Error("DATABASE_URL must be a pooled Neon connection");
    }
    if (requireTestDatabase && connection.username !== "valueit_ci") {
      throw new Error("GitHub checks must use the test-only database role");
    }

    const sql = neon(databaseUrl);
    const [environment] = await sql`
      SELECT EXISTS (
        SELECT 1 FROM pg_roles WHERE rolname = 'valueit_ci'
      ) AS test_role_present
    `.catch(() => {
      throw new Error("Could not verify the test-only database role");
    });
    if (environment?.test_role_present !== true) {
      throw new Error(
        "Refusing to check a database without the test-only role",
      );
    }

    const [row] = await sql`
      SELECT EXISTS (
        SELECT 1 FROM sign_in_identities WHERE email = 'student@example.test'
      ) AS fixture_present
    `.catch(() => {
      throw new Error("Could not read the synthetic test copy");
    });

    expect(row?.fixture_present).toBe(true);
  },
);
