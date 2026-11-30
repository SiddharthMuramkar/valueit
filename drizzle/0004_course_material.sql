CREATE TYPE "public"."passage_kind" AS ENUM('video', 'slide', 'chart', 'workbook');--> statement-breakpoint
CREATE TABLE "material_passages" (
	"version_id" uuid NOT NULL,
	"passage_id" uuid NOT NULL,
	"lessons" integer[] NOT NULL,
	CONSTRAINT "material_passages_version_id_passage_id_pk" PRIMARY KEY("version_id","passage_id")
);
--> statement-breakpoint
CREATE TABLE "material_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"list_file_id" uuid NOT NULL,
	"topic" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	"problems" text[],
	CONSTRAINT "material_versions_list_file_id_unique" UNIQUE("list_file_id")
);
--> statement-breakpoint
CREATE TABLE "passages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"kind" "passage_kind" NOT NULL,
	"text" text NOT NULL,
	"text_hash" text NOT NULL,
	"source_file_id" uuid NOT NULL,
	"place" jsonb NOT NULL,
	"figures" jsonb,
	"class" text NOT NULL,
	"session" text NOT NULL,
	"digest" text NOT NULL,
	CONSTRAINT "passages_digest_unique" UNIQUE("digest")
);
--> statement-breakpoint
CREATE TABLE "source_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"origin" text NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"digest" text NOT NULL,
	"key" text NOT NULL,
	CONSTRAINT "source_files_digest_unique" UNIQUE("digest"),
	CONSTRAINT "source_files_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "lesson_plan_versions" ADD COLUMN "material_version_id" uuid;--> statement-breakpoint
ALTER TABLE "material_passages" ADD CONSTRAINT "material_passages_version_id_material_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."material_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_passages" ADD CONSTRAINT "material_passages_passage_id_passages_id_fk" FOREIGN KEY ("passage_id") REFERENCES "public"."passages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_versions" ADD CONSTRAINT "material_versions_list_file_id_source_files_id_fk" FOREIGN KEY ("list_file_id") REFERENCES "public"."source_files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_source_file_id_source_files_id_fk" FOREIGN KEY ("source_file_id") REFERENCES "public"."source_files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_plan_versions" ADD CONSTRAINT "lesson_plan_versions_material_version_id_material_versions_id_fk" FOREIGN KEY ("material_version_id") REFERENCES "public"."material_versions"("id") ON DELETE no action ON UPDATE no action;