import { relations } from "drizzle-orm";

import { aiAnswerReviews, testAnswers, testAttempts } from "@/db/schema/attempts";
import { courseContentOrder } from "@/db/schema/content-order";
import {
  courseEnrollments,
  courseTeachers,
  courses,
} from "@/db/schema/courses";
import { lectureFiles, lectureProgress, lectures } from "@/db/schema/lectures";
import {
  questionOptions,
  questionValidationRules,
  testQuestions,
  tests,
} from "@/db/schema/tests";
import { userRoles, users } from "@/db/schema/users";

export const usersRelations = relations(users, ({ many }) => ({
  roles: many(userRoles),
  createdCourses: many(courses),
  teachingAssignments: many(courseTeachers),
  enrollments: many(courseEnrollments),
  createdLectures: many(lectures),
  lectureFiles: many(lectureFiles),
  lectureProgress: many(lectureProgress),
  createdTests: many(tests),
  attempts: many(testAttempts),
  answers: many(testAnswers),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, {
    fields: [userRoles.userId],
    references: [users.id],
  }),
}));

export const coursesRelations = relations(courses, ({ one, many }) => ({
  author: one(users, {
    fields: [courses.createdBy],
    references: [users.id],
  }),
  teachers: many(courseTeachers),
  enrollments: many(courseEnrollments),
  lectures: many(lectures),
  tests: many(tests),
  contentOrderItems: many(courseContentOrder),
}));

export const courseContentOrderRelations = relations(courseContentOrder, ({ one }) => ({
  course: one(courses, {
    fields: [courseContentOrder.courseId],
    references: [courses.id],
  }),
  lecture: one(lectures, {
    fields: [courseContentOrder.lectureId],
    references: [lectures.id],
  }),
  test: one(tests, {
    fields: [courseContentOrder.testId],
    references: [tests.id],
  }),
}));

export const courseTeachersRelations = relations(courseTeachers, ({ one }) => ({
  course: one(courses, {
    fields: [courseTeachers.courseId],
    references: [courses.id],
  }),
  teacher: one(users, {
    fields: [courseTeachers.teacherId],
    references: [users.id],
  }),
}));

export const courseEnrollmentsRelations = relations(
  courseEnrollments,
  ({ one, many }) => ({
    course: one(courses, {
      fields: [courseEnrollments.courseId],
      references: [courses.id],
    }),
    learner: one(users, {
      fields: [courseEnrollments.learnerId],
      references: [users.id],
    }),
    lectureProgressItems: many(lectureProgress),
    testAttempts: many(testAttempts),
  })
);

export const lecturesRelations = relations(lectures, ({ one, many }) => ({
  course: one(courses, {
    fields: [lectures.courseId],
    references: [courses.id],
  }),
  files: many(lectureFiles),
  progress: many(lectureProgress),
  tests: many(tests),
  contentOrderItem: many(courseContentOrder),
}));

export const lectureFilesRelations = relations(lectureFiles, ({ one }) => ({
  lecture: one(lectures, {
    fields: [lectureFiles.lectureId],
    references: [lectures.id],
  }),
}));

export const lectureProgressRelations = relations(
  lectureProgress,
  ({ one }) => ({
    lecture: one(lectures, {
      fields: [lectureProgress.lectureId],
      references: [lectures.id],
    }),
    enrollment: one(courseEnrollments, {
      fields: [lectureProgress.courseEnrollmentId],
      references: [courseEnrollments.id],
    }),
  })
);

export const testsRelations = relations(tests, ({ one, many }) => ({
  course: one(courses, {
    fields: [tests.courseId],
    references: [courses.id],
  }),
  lecture: one(lectures, {
    fields: [tests.lectureId],
    references: [lectures.id],
  }),
  questions: many(testQuestions),
  attempts: many(testAttempts),
  contentOrderItem: many(courseContentOrder),
}));

export const testQuestionsRelations = relations(testQuestions, ({ one, many }) => ({
  test: one(tests, {
    fields: [testQuestions.testId],
    references: [tests.id],
  }),
  options: many(questionOptions),
  validationRule: one(questionValidationRules, {
    fields: [testQuestions.id],
    references: [questionValidationRules.questionId],
  }),
  answers: many(testAnswers),
}));

export const questionOptionsRelations = relations(questionOptions, ({ one }) => ({
  question: one(testQuestions, {
    fields: [questionOptions.questionId],
    references: [testQuestions.id],
  }),
}));

export const questionValidationRulesRelations = relations(
  questionValidationRules,
  ({ one }) => ({
    question: one(testQuestions, {
      fields: [questionValidationRules.questionId],
      references: [testQuestions.id],
    }),
  })
);

export const testAttemptsRelations = relations(testAttempts, ({ one, many }) => ({
  test: one(tests, {
    fields: [testAttempts.testId],
    references: [tests.id],
  }),
  learner: one(users, {
    fields: [testAttempts.learnerId],
    references: [users.id],
  }),
  enrollment: one(courseEnrollments, {
    fields: [testAttempts.courseEnrollmentId],
    references: [courseEnrollments.id],
  }),
  answers: many(testAnswers),
}));

export const testAnswersRelations = relations(testAnswers, ({ one }) => ({
  attempt: one(testAttempts, {
    fields: [testAnswers.attemptId],
    references: [testAttempts.id],
  }),
  question: one(testQuestions, {
    fields: [testAnswers.questionId],
    references: [testQuestions.id],
  }),
  aiReview: one(aiAnswerReviews, {
    fields: [testAnswers.id],
    references: [aiAnswerReviews.answerId],
  }),
}));

export const aiAnswerReviewsRelations = relations(aiAnswerReviews, ({ one }) => ({
  answer: one(testAnswers, {
    fields: [aiAnswerReviews.answerId],
    references: [testAnswers.id],
  }),
}));
