DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'content_publication_status'
      AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."content_publication_status" AS ENUM ('draft', 'published', 'archived');
  END IF;
END
$$;--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'course_content_item_type'
      AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."course_content_item_type" AS ENUM ('lecture', 'test');
  END IF;
END
$$;--> statement-breakpoint

ALTER TABLE "lectures"
ADD COLUMN IF NOT EXISTS "publication_status" "content_publication_status" DEFAULT 'draft' NOT NULL;--> statement-breakpoint

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'lectures'
      AND column_name = 'is_published'
  ) THEN
    UPDATE "lectures"
    SET "publication_status" = CASE
      WHEN "is_published" = true THEN 'published'::"content_publication_status"
      ELSE 'draft'::"content_publication_status"
    END;
  END IF;
END
$$;--> statement-breakpoint

DROP INDEX IF EXISTS "lectures_published_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lectures_publication_status_idx" ON "lectures" USING btree ("publication_status");--> statement-breakpoint

ALTER TABLE "lectures" DROP COLUMN IF EXISTS "is_published";--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "course_content_order" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "course_id" uuid NOT NULL,
  "item_type" "course_content_item_type" NOT NULL,
  "lecture_id" uuid,
  "test_id" uuid,
  "order_index" integer NOT NULL
);--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'course_content_order_item_ref_check'
  ) THEN
    ALTER TABLE "course_content_order"
    ADD CONSTRAINT "course_content_order_item_ref_check"
    CHECK (
      (
        ("item_type" = 'lecture' AND "lecture_id" IS NOT NULL AND "test_id" IS NULL)
        OR
        ("item_type" = 'test' AND "test_id" IS NOT NULL AND "lecture_id" IS NULL)
      )
    );
  END IF;
END
$$;--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'course_content_order_course_id_courses_id_fk'
  ) THEN
    ALTER TABLE "course_content_order"
    ADD CONSTRAINT "course_content_order_course_id_courses_id_fk"
    FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id")
    ON DELETE cascade ON UPDATE no action;
  END IF;
END
$$;--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'course_content_order_lecture_id_lectures_id_fk'
  ) THEN
    ALTER TABLE "course_content_order"
    ADD CONSTRAINT "course_content_order_lecture_id_lectures_id_fk"
    FOREIGN KEY ("lecture_id") REFERENCES "public"."lectures"("id")
    ON DELETE cascade ON UPDATE no action;
  END IF;
END
$$;--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'course_content_order_test_id_tests_id_fk'
  ) THEN
    ALTER TABLE "course_content_order"
    ADD CONSTRAINT "course_content_order_test_id_tests_id_fk"
    FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id")
    ON DELETE cascade ON UPDATE no action;
  END IF;
END
$$;--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "course_content_order_course_order_uidx" ON "course_content_order" USING btree ("course_id", "order_index");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "course_content_order_lecture_uidx" ON "course_content_order" USING btree ("lecture_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "course_content_order_test_uidx" ON "course_content_order" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "course_content_order_course_idx" ON "course_content_order" USING btree ("course_id");--> statement-breakpoint

WITH merged AS (
  SELECT
    "course_id",
    'lecture'::"course_content_item_type" AS "item_type",
    "id" AS "lecture_id",
    null::uuid AS "test_id",
    "order_index",
    "updated_at"
  FROM "lectures"
  UNION ALL
  SELECT
    "course_id",
    'test'::"course_content_item_type" AS "item_type",
    null::uuid AS "lecture_id",
    "id" AS "test_id",
    "order_index",
    "updated_at"
  FROM "tests"
),
ranked AS (
  SELECT
    "course_id",
    "item_type",
    "lecture_id",
    "test_id",
    row_number() OVER (
      PARTITION BY "course_id"
      ORDER BY "order_index" ASC, "item_type" ASC, "updated_at" DESC
    ) AS "new_order"
  FROM merged
)
INSERT INTO "course_content_order" ("course_id", "item_type", "lecture_id", "test_id", "order_index")
SELECT "course_id", "item_type", "lecture_id", "test_id", "new_order"
FROM ranked
ON CONFLICT DO NOTHING;--> statement-breakpoint

UPDATE "lectures" AS l
SET "order_index" = cco."order_index"
FROM "course_content_order" AS cco
WHERE cco."lecture_id" = l."id";--> statement-breakpoint

UPDATE "tests" AS t
SET "order_index" = cco."order_index"
FROM "course_content_order" AS cco
WHERE cco."test_id" = t."id";
