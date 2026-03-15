DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'question_check_mode'
      AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."question_check_mode" AS ENUM ('simple', 'ai', 'manual');
  END IF;
END
$$;--> statement-breakpoint

ALTER TYPE "public"."test_question_type" ADD VALUE IF NOT EXISTS 'number';--> statement-breakpoint

ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "check_mode" "question_check_mode" DEFAULT 'simple' NOT NULL;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "accepted_answers" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "case_sensitive" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "ai_rubric" text;--> statement-breakpoint
ALTER TABLE "test_questions" ADD COLUMN IF NOT EXISTS "number_tolerance" numeric(10, 4);--> statement-breakpoint

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'question_validation_rules'
  ) THEN
    UPDATE "test_questions" tq
    SET
      "accepted_answers" = coalesce(qvr."accepted_answers", '[]'::jsonb),
      "case_sensitive" = coalesce(qvr."case_sensitive", false),
      "ai_rubric" = qvr."ai_rubric"
    FROM "question_validation_rules" qvr
    WHERE qvr."question_id" = tq."id";
  END IF;
END
$$;--> statement-breakpoint

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'tests'
      AND column_name = 'open_question_check_mode'
  ) THEN
    UPDATE "test_questions" tq
    SET "check_mode" = CASE
      WHEN tq."type" IN ('single_choice', 'multiple_choice', 'ordering') THEN 'simple'::"question_check_mode"
      WHEN t."open_question_check_mode" = 'ai' THEN 'ai'::"question_check_mode"
      ELSE 'manual'::"question_check_mode"
    END
    FROM "tests" t
    WHERE t."id" = tq."test_id";
  ELSE
    UPDATE "test_questions" tq
    SET "check_mode" = CASE
      WHEN tq."type" IN ('single_choice', 'multiple_choice', 'ordering', 'number', 'one_word')
        THEN 'simple'::"question_check_mode"
      ELSE 'manual'::"question_check_mode"
    END;
  END IF;
END
$$;--> statement-breakpoint

DROP TABLE IF EXISTS "question_validation_rules";--> statement-breakpoint

DROP INDEX IF EXISTS "tests_grading_mode_idx";--> statement-breakpoint
ALTER TABLE "tests" DROP COLUMN IF EXISTS "grading_mode";--> statement-breakpoint
ALTER TABLE "tests" DROP COLUMN IF EXISTS "open_question_check_mode";--> statement-breakpoint

DROP TYPE IF EXISTS "public"."test_grading_mode";--> statement-breakpoint
DROP TYPE IF EXISTS "public"."open_question_check_mode";
