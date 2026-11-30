import { boolean, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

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
