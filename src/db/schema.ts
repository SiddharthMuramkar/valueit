import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { StudentDid } from "@/lesson-attempts/exchange";
import type { NoteContent } from "@/notes/note";
import type {
  AmountSet,
  Amounts,
  AmountsOnScreen,
  SavedWidget,
} from "@/widgets/amounts";
import type { WidgetMessages } from "@/widgets/building-blocks";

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

/**
 * Every published version of a Lesson Plan. A version is never changed or
 * removed, so an attempt can stay on the one it started on.
 */
export const lessonPlanVersions = pgTable(
  "lesson_plan_versions",
  {
    id: uuid().primaryKey().defaultRandom(),
    topic: text().notNull(),
    lesson: integer().notNull(),
    /** The SHA-256 of the Plan as written: what tells one version from another. */
    digest: text().notNull(),
    /** The Plan as written. */
    markdown: text().notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.topic, table.lesson, table.digest)],
);

/** One Student's run through one Lesson. */
export const lessonAttempts = pgTable(
  "lesson_attempts",
  {
    id: uuid().primaryKey().defaultRandom(),
    studentId: text("student_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    topic: text().notNull(),
    lesson: integer().notNull(),
    /** The Plan version the attempt started on. */
    planVersionId: uuid("plan_version_id")
      .notNull()
      .references(() => lessonPlanVersions.id),
    /** The number of the idea the Student is on. */
    currentIdea: integer("current_idea").notNull().default(1),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /**
     * When the Student reached "What to keep", having got every Test
     * intuition right. Missing while the attempt is unfinished.
     */
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [unique().on(table.studentId, table.topic, table.lesson)],
);

/**
 * The conversation of an attempt: one row for each turn that has ended, with
 * what the Student did and the Chatbot's actual reply.
 */
export const exchanges = pgTable(
  "exchanges",
  {
    id: uuid().primaryKey().defaultRandom(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => lessonAttempts.id, { onDelete: "cascade" }),
    /** Its place in the conversation, counted from 1. */
    place: integer().notNull(),
    /** The idea the Student was on. */
    idea: integer().notNull(),
    did: jsonb().$type<StudentDid>().notNull(),
    /** The amounts on each Widget on screen, as the Chatbot was given them. */
    amounts: jsonb().$type<AmountsOnScreen>().notNull().default({}),
    /** The Chatbot's words, as the Student reads them. */
    reply: text().notNull(),
    /**
     * The reply exactly as the model wrote it, Widgets and all, so the same
     * exchange can be tried again after a fix. Missing on exchanges saved
     * before replies were kept whole.
     */
    replyAsWritten: text("reply_as_written"),
    /** The Widgets actually shown by this answer, including a successful repair. Null on older exchanges. */
    builtWidgets: jsonb("built_widgets").$type<SavedWidget[]>(),
    /** The amounts the reply set on a Widget on screen. */
    amountsSet: jsonb("amounts_set").$type<AmountSet[]>().notNull().default([]),
    endedAt: timestamp("ended_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.attemptId, table.place)],
);

/**
 * The Widgets of an attempt: each as the list of A2UI messages that built it,
 * which names its Building block set, and the amounts the Student has set on
 * it now. Reopening replays them, with no call to the Chatbot.
 */
export const widgets = pgTable(
  "widgets",
  {
    id: uuid().primaryKey().defaultRandom(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => lessonAttempts.id, { onDelete: "cascade" }),
    /** The Widget's surface id, which the Chatbot gave it. */
    surfaceId: text("surface_id").notNull(),
    messages: jsonb().$type<WidgetMessages>().notNull(),
    amounts: jsonb().$type<Amounts>().notNull(),
    builtAt: timestamp("built_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.attemptId, table.surfaceId)],
);

/** The saved material is a snapshot. Its Lesson attempt supplies ownership and context. */
export const notes = pgTable("notes", {
  id: uuid().primaryKey().defaultRandom(),
  attemptId: uuid("attempt_id")
    .notNull()
    .references(() => lessonAttempts.id, { onDelete: "cascade" }),
  idea: integer().notNull(),
  line: text().notNull().default(""),
  content: jsonb().$type<NoteContent>().notNull(),
  savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
});
