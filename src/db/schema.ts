import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { passageSetting } from "@/ai-services/embedding-settings";
import type { ModelJob } from "@/ai-services/model-jobs";
import { type Reach, searchOutcomes } from "@/ai-services/searching";
import type { Figure, Place } from "@/course-material/passage";
import type { Citation, StudentDid } from "@/lesson-attempts/exchange";
import type { NoteContent } from "@/notes/note";
import type {
  AmountSet,
  Amounts,
  AmountsOnScreen,
  SavedWidget,
} from "@/widgets/amounts";
import type { WidgetMessages } from "@/widgets/building-blocks";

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
 * The private list of source files. Each file's bytes sit in the private
 * bucket under a key made from their SHA-256, so a changed file is a new
 * entry and the earlier one stays. Nothing here is ever removed.
 */
export const sourceFiles = pgTable("source_files", {
  id: uuid().primaryKey().defaultRandom(),
  /** The file's name, as the owner added it. */
  name: text().notNull(),
  /** Where it came from, in the owner's words: an address or a description. */
  origin: text().notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  /** The SHA-256 of the file's bytes, which they are checked against before use. */
  digest: text().notNull().unique(),
  /** Where the bytes sit in the private bucket. */
  key: text().notNull().unique(),
});

/**
 * A version of one Topic's course material: what one import of a passage list
 * prepared. It is published in one step, and the latest published version is
 * the Topic's current material. A version is never changed once published,
 * nor removed, so a Plan can rest on it.
 */
export const materialVersions = pgTable("material_versions", {
  id: uuid().primaryKey().defaultRandom(),
  /** The passage list it was imported from. Importing it again changes nothing. */
  listFileId: uuid("list_file_id")
    .notNull()
    .unique()
    .references(() => sourceFiles.id),
  /** The Topic its passages belong to, once the list has been read. */
  topic: text(),
  startedAt: timestamp("started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  /** Set in one step once the version is prepared and checked in full. */
  publishedAt: timestamp("published_at", { withTimezone: true }),
  /** Why the import refused to publish it, when it did. */
  problems: text().array(),
});

export const passageKind = pgEnum("passage_kind", [
  "video",
  "slide",
  "chart",
  "workbook",
]);

/**
 * Passages of Damodaran's material, as kept. A passage is never changed: one
 * whose text, place or figures differ is another row. Which Topic and Lessons
 * it belongs to is kept apart, in `materialPassages`.
 */
export const passages = pgTable("passages", {
  id: uuid().primaryKey().defaultRandom(),
  /** The stable reference a Lesson Plan names it by. */
  reference: text().notNull(),
  kind: passageKind().notNull(),
  /** Its exact text. */
  text: text().notNull(),
  /** The SHA-256 of its text. */
  textHash: text("text_hash").notNull(),
  /** The file it was taken from. */
  sourceFileId: uuid("source_file_id")
    .notNull()
    .references(() => sourceFiles.id),
  /** Where it sits in that file. */
  place: jsonb().$type<Place>().notNull(),
  /** For a chart, table or workbook: its figures, with their labels and units. */
  figures: jsonb().$type<Figure[]>(),
  /** Damodaran's Class and Session it comes from. */
  class: text().notNull(),
  session: text().notNull(),
  /** The SHA-256 of everything above: what tells one passage from another. */
  digest: text().notNull().unique(),
  /**
   * The Voyage model that made its vector from its text, with the setting for
   * stored passages. The import sets both once, and only on a passage that
   * has none; it does not change what the passage keeps.
   */
  embeddingModel: text("embedding_model"),
  embedding: vector({ dimensions: passageSetting.dimensions }),
});

/** Which passages a version of the material holds, and the Lessons using each. */
export const materialPassages = pgTable(
  "material_passages",
  {
    versionId: uuid("version_id")
      .notNull()
      .references(() => materialVersions.id),
    passageId: uuid("passage_id")
      .notNull()
      .references(() => passages.id),
    lessons: integer().array().notNull(),
  },
  (table) => [primaryKey({ columns: [table.versionId, table.passageId] })],
);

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
    /**
     * The version of the course material the Plan rests on: the Topic's current
     * material when the Plan was published. Its named passages come from here.
     */
    materialVersionId: uuid("material_version_id").references(
      () => materialVersions.id,
    ),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.topic, table.lesson, table.digest)],
);

/** Deployments in order. Republishing older text reuses its immutable version. */
export const lessonPlanPublications = pgTable("lesson_plan_publications", {
  number: integer()
    .primaryKey()
    .generatedAlwaysAsIdentity({ name: "lesson_plan_publication_order" }),
  correction: text(),
  versionId: uuid("version_id")
    .notNull()
    .references(() => lessonPlanVersions.id, { onDelete: "cascade" }),
});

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
    /** The pinned version, updated only when a turn adopts a teaching correction. */
    planVersionId: uuid("plan_version_id")
      .notNull()
      .references(() => lessonPlanVersions.id),
    /** Absent on attempts that predate deployment-time publication. */
    publicationNumber: integer("publication_number").references(
      () => lessonPlanPublications.number,
    ),
    /** One for the first run through the Lesson; one more each time it is taken again. */
    number: integer("attempt_number").notNull().default(1),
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
  (table) => [
    unique("lesson_attempt_number_unique").on(
      table.studentId,
      table.topic,
      table.lesson,
      table.number,
    ),
  ],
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
    ended: turnEnded().notNull().default("answered"),
    /**
     * The Chatbot's words, as the Student reads them, or the model's refusal
     * when it declined.
     */
    reply: text().notNull(),
    /** The web pages the reply cites, each at its place in the reply. */
    citations: jsonb().$type<Citation[]>().notNull().default([]),
    /**
     * The reply exactly as the model wrote it, Widgets and all, so the same
     * exchange can be tried again after a fix. Missing on exchanges saved
     * before replies were kept whole.
     */
    replyAsWritten: text("reply_as_written"),
    /** Checked Widgets that were shown; NULL for turns before Notes. */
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
    builtForYou: boolean("built_for_you").notNull().default(false),
    messages: jsonb().$type<WidgetMessages>().notNull(),
    amounts: jsonb().$type<Amounts>().notNull(),
    builtAt: timestamp("built_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique().on(table.attemptId, table.surfaceId)],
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

/** Private teaching context, separate from a person's sign-in record and saved Notes. */
export const studentNotes = pgTable("student_notes", {
  studentId: text("student_id")
    .primaryKey()
    .references(() => people.id, { onDelete: "cascade" }),
  note: text().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }).notNull(),
});

export const searchOutcome = pgEnum("search_outcome", searchOutcomes);

/**
 * The Lesson turn's own record of each search of the course material the
 * Chatbot asked for: how it came out, and where the app searched. It keeps
 * neither the phrase searched for nor any passage's text.
 */
export const materialSearches = pgTable("material_searches", {
  id: uuid().primaryKey().defaultRandom(),
  attemptId: uuid("attempt_id")
    .notNull()
    .references(() => lessonAttempts.id, { onDelete: "cascade" }),
  /** The place in the conversation of the turn that asked for it. */
  place: integer().notNull(),
  /** Which search of its turn it was, counted from 1. */
  number: integer().notNull(),
  outcome: searchOutcome().notNull(),
  /** The reach the Chatbot asked for, when it asked well. */
  reach: text().$type<Reach>(),
  /**
   * Where the app searched, when it did: the attempt's Topic, and its Lesson
   * when the reach was this Lesson.
   */
  topic: text(),
  lesson: integer(),
  /** The references of the passages found, closest first. */
  found: text().array().notNull(),
  /** How long it took, in milliseconds. */
  took: integer("took_ms").notNull(),
  searchedAt: timestamp("searched_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** The saved material is a snapshot. Its Lesson attempt supplies ownership and context. */
export const notes = pgTable("notes", {
  id: uuid().primaryKey().defaultRandom(),
  attemptId: uuid("attempt_id")
    .notNull()
    .references(() => lessonAttempts.id, { onDelete: "cascade" }),
  /** The source Plan stays with the Note if the attempt later adopts a correction. */
  planVersionId: uuid("plan_version_id").references(
    () => lessonPlanVersions.id,
  ),
  idea: integer().notNull(),
  line: text().notNull().default(""),
  content: jsonb().$type<NoteContent>().notNull(),
  savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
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
