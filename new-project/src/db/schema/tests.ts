import {
  boolean,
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

import { courses } from "@/db/schema/courses";
import {
  openQuestionCheckModeEnum,
  testGradingModeEnum,
  testQuestionTypeEnum,
} from "@/db/schema/enums";
import { lectures } from "@/db/schema/lectures";
import { users } from "@/db/schema/users";

export const tests = pgTable(
  "tests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    lectureId: uuid("lecture_id").references(() => lectures.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    instructionsMarkdown: text("instructions_markdown"),
    orderIndex: integer("order_index").notNull(),
    isPublished: boolean("is_published").notNull().default(false),
    gradingMode: testGradingModeEnum("grading_mode")
      .notNull()
      .default("automatic"),
    openQuestionCheckMode: openQuestionCheckModeEnum("open_question_check_mode")
      .notNull()
      .default("ai"),
    maxAttempts: integer("max_attempts").notNull().default(1),
    passingScorePercent: numeric("passing_score_percent", {
      precision: 5,
      scale: 2,
    }),
    timeLimitMinutes: integer("time_limit_minutes"),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(false),
    showCorrectAnswersAfterSubmit: boolean("show_correct_answers_after_submit")
      .notNull()
      .default(false),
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
    uniqueIndex("tests_course_order_uidx").on(table.courseId, table.orderIndex),
    index("tests_course_idx").on(table.courseId),
    index("tests_lecture_idx").on(table.lectureId),
    index("tests_grading_mode_idx").on(table.gradingMode),
  ]
);

export const testQuestions = pgTable(
  "test_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    testId: uuid("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    type: testQuestionTypeEnum("type").notNull(),
    prompt: text("prompt").notNull(),
    helpText: text("help_text"),
    points: numeric("points", { precision: 7, scale: 2 }).notNull().default("1"),
    orderIndex: integer("order_index").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("test_questions_test_order_uidx").on(table.testId, table.orderIndex),
    index("test_questions_type_idx").on(table.type),
  ]
);

export const questionOptions = pgTable(
  "question_options",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => testQuestions.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    value: text("value"),
    isCorrect: boolean("is_correct").notNull().default(false),
    orderIndex: integer("order_index").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("question_options_question_order_uidx").on(
      table.questionId,
      table.orderIndex
    ),
    index("question_options_question_idx").on(table.questionId),
  ]
);

export const questionValidationRules = pgTable(
  "question_validation_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => testQuestions.id, { onDelete: "cascade" }),
    caseSensitive: boolean("case_sensitive").notNull().default(false),
    acceptedAnswers: jsonb("accepted_answers")
      .$type<string[]>()
      .notNull()
      .default([]),
    aiRubric: text("ai_rubric"),
    minWords: integer("min_words"),
    maxWords: integer("max_words"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("question_validation_rules_question_uidx").on(table.questionId)]
);
