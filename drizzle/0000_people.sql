CREATE TYPE "public"."access" AS ENUM('awaiting', 'approved', 'removed');--> statement-breakpoint
CREATE TABLE "people" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"access" "access" DEFAULT 'awaiting' NOT NULL,
	"is_owner" boolean DEFAULT false NOT NULL,
	"first_signed_in_at" timestamp with time zone DEFAULT now() NOT NULL
);
