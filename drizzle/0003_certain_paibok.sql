DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'question_check_mode'
      AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."question_check_mode" AS ENUM('simple', 'ai', 'manual');
  END IF;
END
$$;--> statement-breakpoint

ALTER TYPE "public"."test_question_type" ADD VALUE IF NOT EXISTS 'number';--> statement-breakpoint

ALTER TABLE IF EXISTS "question_validation_rules" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE IF EXISTS "question_validation_rules" CASCADE;--> statement-breakpoint
DROP INDEX IF EXISTS "tests_grading_mode_idx";--> statement-breakpoint

ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "check_mode" "question_check_mode" DEFAULT 'simple' NOT NULL;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "accepted_answers" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "case_sensitive" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "ai_rubric" text;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "number_tolerance" numeric(10, 4);--> statement-breakpoint

ALTER TABLE "tests" DROP COLUMN IF EXISTS "grading_mode";--> statement-breakpoint
ALTER TABLE "tests" DROP COLUMN IF EXISTS "open_question_check_mode";--> statement-breakpoint

DROP TYPE IF EXISTS "public"."open_question_check_mode";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."test_grading_mode";
