CREATE TYPE "public"."turn_ended" AS ENUM('answered', 'declined');--> statement-breakpoint
ALTER TABLE "exchanges" ADD COLUMN "ended" "turn_ended" DEFAULT 'answered' NOT NULL;