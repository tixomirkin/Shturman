import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { courseEnrollments } from "@/db/schema/courses";
import { answerGradingStatusEnum, testAttemptStatusEnum } from "@/db/schema/enums";
import { questionOptions, testQuestions, tests } from "@/db/schema/tests";
import { users } from "@/db/schema/users";

export const testAttempts = pgTable(
  "test_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    testId: uuid("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    courseEnrollmentId: uuid("course_enrollment_id")
      .notNull()
      .references(() => courseEnrollments.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    status: testAttemptStatusEnum("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    autoScore: numeric("auto_score", { precision: 7, scale: 2 }),
    manualScore: numeric("manual_score", { precision: 7, scale: 2 }),
    finalScore: numeric("final_score", { precision: 7, scale: 2 }),
    checkedBy: uuid("checked_by").references(() => users.id, {
      onDelete: "set null",
    }),
    graderFeedback: text("grader_feedback"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("test_attempts_test_learner_number_uidx").on(
      table.testId,
      table.learnerId,
      table.attemptNumber
    ),
    index("test_attempts_status_idx").on(table.status),
    index("test_attempts_learner_idx").on(table.learnerId),
  ]
);

export const testAnswers = pgTable(
  "test_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => testAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => testQuestions.id, { onDelete: "cascade" }),
    answerText: text("answer_text"),
    selectedOptionIds: jsonb("selected_option_ids").$type<string[]>().default([]),
    orderedOptionIds: jsonb("ordered_option_ids").$type<string[]>().default([]),
    autoScore: numeric("auto_score", { precision: 7, scale: 2 }),
    manualScore: numeric("manual_score", { precision: 7, scale: 2 }),
    finalScore: numeric("final_score", { precision: 7, scale: 2 }),
    gradingStatus: answerGradingStatusEnum("grading_status")
      .notNull()
      .default("pending"),
    aiFeedback: text("ai_feedback"),
    teacherFeedback: text("teacher_feedback"),
    gradedBy: uuid("graded_by").references(() => users.id, { onDelete: "set null" }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("test_answers_attempt_question_uidx").on(
      table.attemptId,
      table.questionId
    ),
    index("test_answers_grading_status_idx").on(table.gradingStatus),
  ]
);

export const aiAnswerReviews = pgTable(
  "ai_answer_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    answerId: uuid("answer_id")
      .notNull()
      .references(() => testAnswers.id, { onDelete: "cascade" }),
    model: varchar("model", { length: 120 }).notNull(),
    promptVersion: varchar("prompt_version", { length: 60 }),
    score: numeric("score", { precision: 7, scale: 2 }),
    rationale: text("rationale"),
    rawResponse: jsonb("raw_response"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("ai_answer_reviews_answer_uidx").on(table.answerId)]
);

export const testAnswerOptionSelections = pgTable(
  "test_answer_option_selections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    answerId: uuid("answer_id")
      .notNull()
      .references(() => testAnswers.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => questionOptions.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index"),
  },
  (table) => [
    uniqueIndex("test_answer_option_selections_answer_option_uidx").on(
      table.answerId,
      table.optionId
    ),
    index("test_answer_option_selections_answer_idx").on(table.answerId),
  ]
);
