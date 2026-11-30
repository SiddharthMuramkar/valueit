CREATE TABLE "lesson_plan_publications" (
	"number" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "lesson_plan_publication_order" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"correction" text,
	"version_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lesson_attempts" ADD COLUMN "publication_number" integer;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "plan_version_id" uuid;--> statement-breakpoint
ALTER TABLE "lesson_plan_publications" ADD CONSTRAINT "lesson_plan_publications_version_id_lesson_plan_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."lesson_plan_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_attempts" ADD CONSTRAINT "lesson_attempts_publication_number_lesson_plan_publications_number_fk" FOREIGN KEY ("publication_number") REFERENCES "public"."lesson_plan_publications"("number") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_plan_version_id_lesson_plan_versions_id_fk" FOREIGN KEY ("plan_version_id") REFERENCES "public"."lesson_plan_versions"("id") ON DELETE no action ON UPDATE no action;