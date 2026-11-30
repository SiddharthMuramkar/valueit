CREATE TABLE "exchanges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"place" integer NOT NULL,
	"idea" integer NOT NULL,
	"did" jsonb NOT NULL,
	"reply" text NOT NULL,
	"ended_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exchanges_attempt_id_place_unique" UNIQUE("attempt_id","place")
);
--> statement-breakpoint
CREATE TABLE "lesson_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" text NOT NULL,
	"topic" text NOT NULL,
	"lesson" integer NOT NULL,
	"plan_version_id" uuid NOT NULL,
	"current_idea" integer DEFAULT 1 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_attempts_student_id_topic_lesson_unique" UNIQUE("student_id","topic","lesson")
);
--> statement-breakpoint
CREATE TABLE "lesson_plan_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic" text NOT NULL,
	"lesson" integer NOT NULL,
	"digest" text NOT NULL,
	"markdown" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_plan_versions_topic_lesson_digest_unique" UNIQUE("topic","lesson","digest")
);
--> statement-breakpoint
ALTER TABLE "exchanges" ADD CONSTRAINT "exchanges_attempt_id_lesson_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."lesson_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_attempts" ADD CONSTRAINT "lesson_attempts_student_id_people_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_attempts" ADD CONSTRAINT "lesson_attempts_plan_version_id_lesson_plan_versions_id_fk" FOREIGN KEY ("plan_version_id") REFERENCES "public"."lesson_plan_versions"("id") ON DELETE no action ON UPDATE no action;