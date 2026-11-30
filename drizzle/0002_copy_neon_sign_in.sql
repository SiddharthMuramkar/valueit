-- Brings everyone Neon's managed sign-in already knows into ValueIt's own
-- sign-in tables, under the same ids, so each person keeps their record in
-- `people`: their approval, and the owner's mark. Google accounts come with
-- them, so a returning person's next Google sign-in finds them. Tokens and
-- passwords stay behind; nothing in ValueIt uses them.
-- A database without Neon's sign-in has nothing to bring.
DO $$
BEGIN
  IF to_regclass('neon_auth."user"') IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO "sign_in_identities"
    ("id", "name", "email", "email_verified", "image", "created_at", "updated_at")
  SELECT "id"::text, "name", "email", "emailVerified", "image", "createdAt", "updatedAt"
  FROM neon_auth."user"
  ON CONFLICT DO NOTHING;

  INSERT INTO "sign_in_accounts"
    ("id", "account_id", "provider_id", "user_id", "scope", "created_at", "updated_at")
  SELECT account."id"::text, account."accountId", account."providerId",
         account."userId"::text, account."scope", account."createdAt", account."updatedAt"
  FROM neon_auth.account AS account
  JOIN "sign_in_identities" AS identity ON identity."id" = account."userId"::text
  WHERE account."providerId" = 'google'
  ON CONFLICT DO NOTHING;
END
$$;
