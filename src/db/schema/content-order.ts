import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { courses } from "@/db/schema/courses";
import { courseContentItemTypeEnum } from "@/db/schema/enums";
import { lectures } from "@/db/schema/lectures";
import { tests } from "@/db/schema/tests";

export const courseContentOrder = pgTable(
  "course_content_order",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    itemType: courseContentItemTypeEnum("item_type").notNull(),
    lectureId: uuid("lecture_id").references(() => lectures.id, { onDelete: "cascade" }),
    testId: uuid("test_id").references(() => tests.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
  },
  (table) => [
    uniqueIndex("course_content_order_course_order_uidx").on(table.courseId, table.orderIndex),
    uniqueIndex("course_content_order_lecture_uidx").on(table.lectureId),
    uniqueIndex("course_content_order_test_uidx").on(table.testId),
    index("course_content_order_course_idx").on(table.courseId),
    check(
      "course_content_order_item_ref_check",
      sql`(
        (item_type = 'lecture' AND lecture_id IS NOT NULL AND test_id IS NULL)
        OR
        (item_type = 'test' AND test_id IS NOT NULL AND lecture_id IS NULL)
      )`
    ),
  ]
);
