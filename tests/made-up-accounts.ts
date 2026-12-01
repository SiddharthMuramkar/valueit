import { neon } from "@neondatabase/serverless";

/**
 * The made-up accounts every test copy holds, under ids of their own. The
 * stand-in for sign-in offers each of them on its sign-in page.
 */
export const madeUpAccounts = [
  {
    id: "made-up:owner",
    email: "owner@example.test",
    name: "Fixture Owner",
    access: "approved",
    isOwner: true,
  },
  {
    id: "made-up:awaiting",
    email: "awaiting@example.test",
    name: "Fixture Awaiting",
    access: "awaiting",
    isOwner: false,
  },
  {
    id: "made-up:removed",
    email: "removed@example.test",
    name: "Fixture Removed",
    access: "removed",
    isOwner: false,
  },
  {
    id: "made-up:student",
    email: "student@example.test",
    name: "Fixture Student",
    access: "approved",
    isOwner: false,
  },
  {
    id: "made-up:another-student",
    email: "another-student@example.test",
    name: "Fixture Second Student",
    access: "approved",
    isOwner: false,
  },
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

  // The same addresses under any other id: records from before sign-in
  // moved to Clerk, which the migration that moved it may not have reached.
  await sql`
    DELETE FROM people
    WHERE email = ANY(${madeUpAccounts.map(({ email }) => email)})
      AND id <> ALL(${madeUpAccounts.map(({ id }) => id)})
      AND id NOT LIKE 'stand-in:%'
  `;

  const written = await sql`
    INSERT INTO people (id, email, name, access, is_owner)
    SELECT account.id, account.email, account.name,
           account.access::access, account."isOwner"
    FROM jsonb_to_recordset(${JSON.stringify(madeUpAccounts)}::jsonb)
      AS account (id text, email text, name text, access text, "isOwner" boolean)
    ON CONFLICT (id) DO UPDATE SET
      email = EXCLUDED.email,
      name = EXCLUDED.name,
      access = EXCLUDED.access,
      is_owner = EXCLUDED.is_owner
    RETURNING email
  `;
  if (written.length !== madeUpAccounts.length) {
    throw new Error("Could not put back every made-up account");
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
