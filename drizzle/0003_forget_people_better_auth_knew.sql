-- Sign-in moved to Clerk, which gives every person a new id (`user_…`).
-- Records under the ids Neon's sign-in and Better Auth gave are forgotten
-- with those services' tables. On 30 November 2026 Production held only
-- the owner's, and the owner is marked again on their first Clerk sign-in,
-- from `VALUEIT_OWNER_EMAIL`. A test copy's made-up accounts are put back
-- by `pnpm db:seed` under ids of their own.
DO $$
BEGIN
  IF to_regclass('public.sign_in_identities') IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM "people"
  WHERE "id" IN (SELECT "id" FROM "sign_in_identities");
END
$$;
