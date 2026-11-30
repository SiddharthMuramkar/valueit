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
import type { ModelJob } from "@/ai-services/model-jobs";
import type { Citation, StudentDid } from "@/lesson-attempts/exchange";

export const access = pgEnum("access", ["awaiting", "approved", "removed"]);

/** How a saved turn ended: the Chatbot answered, or the model declined. */
export const turnEnded = pgEnum("turn_ended", ["answered", "declined"]);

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
    ended: turnEnded().notNull().default("answered"),
    /** The Chatbot's words, or the model's refusal when it declined. */
    reply: text().notNull(),
    /** The web pages the reply cites, each at its place in the reply. */
    citations: jsonb().$type<Citation[]>().notNull().default([]),
    endedAt: timestamp("ended_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.attemptId, table.place)],
);

/**
 * One row for every call to a model, made at the AI services boundary: whom
 * it was for, which model job, which model, and how much it used.
 */
export const usageRecords = pgTable("usage_records", {
  id: uuid().primaryKey().defaultRandom(),
  studentId: text("student_id")
    .notNull()
    .references(() => people.id, { onDelete: "cascade" }),
  job: text().$type<ModelJob>().notNull(),
  model: text().notNull(),
  /**
   * Tokens in and out, as the service reported them. Empty when no reply came
   * back to say.
   */
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  /**
   * The calls the model made to web search, as the reply reported them.
   * Empty when no reply came back to say.
   */
  webSearches: integer("web_searches"),
  calledAt: timestamp("called_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
