import {
  bigint,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { courseEnrollments, courses } from "@/db/schema/courses";
import {
  contentPublicationStatusEnum,
  lectureProgressStatusEnum,
} from "@/db/schema/enums";
import { users } from "@/db/schema/users";

export const lectures = pgTable(
  "lectures",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    summary: text("summary"),
    markdownContent: text("markdown_content").notNull(),
    orderIndex: integer("order_index").notNull(),
    estimatedMinutes: integer("estimated_minutes"),
    publicationStatus: contentPublicationStatusEnum("publication_status")
      .notNull()
      .default("draft"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedBy: uuid("updated_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("lectures_course_order_uidx").on(table.courseId, table.orderIndex),
    index("lectures_course_idx").on(table.courseId),
    index("lectures_publication_status_idx").on(table.publicationStatus),
  ]
);

export const lectureFiles = pgTable(
  "lecture_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    lectureId: uuid("lecture_id")
      .notNull()
      .references(() => lectures.id, { onDelete: "cascade" }),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileUrl: text("file_url").notNull(),
    mimeType: varchar("mime_type", { length: 120 }),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("lecture_files_lecture_idx").on(table.lectureId)]
);

export const lectureProgress = pgTable(
  "lecture_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    lectureId: uuid("lecture_id")
      .notNull()
      .references(() => lectures.id, { onDelete: "cascade" }),
    courseEnrollmentId: uuid("course_enrollment_id")
      .notNull()
      .references(() => courseEnrollments.id, { onDelete: "cascade" }),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: lectureProgressStatusEnum("status")
      .notNull()
      .default("not_started"),
    progressPercent: integer("progress_percent").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("lecture_progress_lecture_learner_uidx").on(
      table.lectureId,
      table.learnerId
    ),
    index("lecture_progress_enrollment_idx").on(table.courseEnrollmentId),
    index("lecture_progress_status_idx").on(table.status),
  ]
);
