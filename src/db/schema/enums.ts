import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "learner",
  "teacher",
  "admin",
]);

export const courseStatusEnum = pgEnum("course_status", [
  "draft",
  "published",
  "archived",
]);

export const contentPublicationStatusEnum = pgEnum("content_publication_status", [
  "draft",
  "published",
  "archived",
]);

export const courseContentItemTypeEnum = pgEnum("course_content_item_type", [
  "lecture",
  "test",
]);

export const enrollmentStatusEnum = pgEnum("enrollment_status", [
  "active",
  "completed",
  "removed",
]);

export const lectureProgressStatusEnum = pgEnum("lecture_progress_status", [
  "not_started",
  "in_progress",
  "completed",
]);

export const testQuestionTypeEnum = pgEnum("test_question_type", [
  "single_choice",
  "multiple_choice",
  "ordering",
  "open_text",
  "one_word",
]);

export const testGradingModeEnum = pgEnum("test_grading_mode", [
  "automatic",
  "semi_automatic",
  "manual",
]);

export const openQuestionCheckModeEnum = pgEnum("open_question_check_mode", [
  "ai",
  "teacher",
]);

export const testAttemptStatusEnum = pgEnum("test_attempt_status", [
  "in_progress",
  "submitted",
  "graded",
  "cancelled",
]);

export const answerGradingStatusEnum = pgEnum("answer_grading_status", [
  "pending",
  "auto_graded",
  "ai_reviewed",
  "teacher_reviewed",
]);

export const authChallengeTypeEnum = pgEnum("auth_challenge_type", [
  "passkey_login",
  "passkey_register",
  "step_up",
]);

export const authFailureReasonEnum = pgEnum("auth_failure_reason", [
  "invalid_credentials",
  "rate_limited",
  "invalid_2fa",
  "invalid_passkey",
  "inactive_user",
]);
