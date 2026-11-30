import { neon } from "@neondatabase/serverless";

/**
 * The made-up accounts every test copy holds. Their sign-in identities already
 * exist in the test copy; this gives each one ValueIt's own record.
 */
export const madeUpAccounts = [
  { email: "owner@example.test", access: "approved", isOwner: true },
  { email: "awaiting@example.test", access: "awaiting", isOwner: false },
  { email: "removed@example.test", access: "removed", isOwner: false },
  { email: "student@example.test", access: "approved", isOwner: false },
  { email: "another-student@example.test", access: "approved", isOwner: false },
] as const;

/** Connects only to a copy containing the test-only role. */
export async function testCopy(databaseUrl: string) {
  const sql = neon(databaseUrl);

  const [database] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM pg_roles WHERE rolname = 'valueit_ci'
    ) AS is_test_copy
  `;
  if (database?.is_test_copy !== true) {
    throw new Error("Refusing to write made-up data outside a test copy");
  }

  return sql;
}

/** Puts the made-up accounts back as listed above. */
export async function resetMadeUpAccounts(databaseUrl: string) {
  const sql = await testCopy(databaseUrl);
  const written = await sql`
    INSERT INTO people (id, email, name, access, is_owner)
    SELECT identity.id::text, identity.email, identity.name,
           account.access::access, account."isOwner"
    FROM jsonb_to_recordset(${JSON.stringify(madeUpAccounts)}::jsonb)
      AS account (email text, access text, "isOwner" boolean)
    JOIN neon_auth."user" AS identity ON identity.email = account.email
    ON CONFLICT (id) DO UPDATE SET
      email = EXCLUDED.email,
      name = EXCLUDED.name,
      access = EXCLUDED.access,
      is_owner = EXCLUDED.is_owner
    RETURNING email
  `;
  if (written.length !== madeUpAccounts.length) {
    throw new Error("The test copy is missing a made-up sign-in identity");
  }

  // People a browser test invented and an interrupted run left behind.
  await sql`
    DELETE FROM people
    WHERE id LIKE 'stand-in:%'
      AND first_signed_in_at < now() - interval '1 day'
  `;
}

if (import.meta.main) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  await resetMadeUpAccounts(databaseUrl);
  console.log("The made-up accounts are in place.");
}
