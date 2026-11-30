ALTER TABLE "lesson_attempts" DROP CONSTRAINT "lesson_attempts_student_id_topic_lesson_unique";--> statement-breakpoint
ALTER TABLE "lesson_attempts" ADD COLUMN "attempt_number" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "lesson_attempts" ADD CONSTRAINT "lesson_attempt_number_unique" UNIQUE("student_id","topic","lesson","attempt_number");