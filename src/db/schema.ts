import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const access = pgEnum("access", ["awaiting", "approved", "removed"]);

/** ValueIt's own record of each person who has signed in. */
export const people = pgTable("people", {
  /** The id the sign-in service gives this person. */
  id: text().primaryKey(),
  email: text().notNull(),
  name: text().notNull(),
  access: access().notNull().default("awaiting"),
  isOwner: boolean("is_owner").notNull().default(false),
  firstSignedInAt: timestamp("first_signed_in_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/*
 * The sign-in service's own tables: Better Auth's user, session, account and
 * verification models (`src/access/auth.ts`). Their field names are Better
 * Auth's. Nothing but the sign-in service writes them.
 */

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Who the sign-in service says someone is: one per email address. */
export const signInIdentities = pgTable("sign_in_identities", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** A browser that is signed in. */
export const signInSessions = pgTable(
  "sign_in_sessions",
  {
    id: text().primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => signInIdentities.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("sign_in_sessions_user_id_idx").on(table.userId)],
);

/** The Google account an identity signs in with. */
export const signInAccounts = pgTable(
  "sign_in_accounts",
  {
    id: text().primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => signInIdentities.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("sign_in_accounts_user_id_idx").on(table.userId),
    uniqueIndex("sign_in_accounts_provider_account_idx").on(
      table.providerId,
      table.accountId,
    ),
  ],
);

/** Short-lived values the sign-in service checks once. */
export const signInVerifications = pgTable(
  "sign_in_verifications",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("sign_in_verifications_identifier_idx").on(table.identifier),
  ],
);
