CREATE TABLE "widgets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"surface_id" text NOT NULL,
	"messages" jsonb NOT NULL,
	"amounts" jsonb NOT NULL,
	"built_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "widgets_attempt_id_surface_id_unique" UNIQUE("attempt_id","surface_id")
);
--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "amounts" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "reply_as_written" text;--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "amounts_set" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "widgets" ADD CONSTRAINT "widgets_attempt_id_lesson_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."lesson_attempts"("id") ON DELETE cascade ON UPDATE no action;