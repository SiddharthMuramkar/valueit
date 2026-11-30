CREATE TYPE "public"."search_outcome" AS ENUM('found', 'nothing found', 'unavailable', 'badly asked', 'over the limit');--> statement-breakpoint
CREATE TABLE "material_searches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"place" integer NOT NULL,
	"number" integer NOT NULL,
	"outcome" "search_outcome" NOT NULL,
	"reach" text,
	"topic" text,
	"lesson" integer,
	"found" text[] NOT NULL,
	"took_ms" integer NOT NULL,
	"searched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "passages" ADD COLUMN "embedding_model" text;--> statement-breakpoint
ALTER TABLE "passages" ADD COLUMN "embedding" vector(1024);--> statement-breakpoint
ALTER TABLE "material_searches" ADD CONSTRAINT "material_searches_attempt_id_lesson_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."lesson_attempts"("id") ON DELETE cascade ON UPDATE no action;