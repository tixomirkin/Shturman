import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(255),
  email: z.email().max(320),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(8).max(128),
    newPassword: z.string().min(8).max(128),
    confirmPassword: z.string().min(8).max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Пароли не совпадают",
  });

export const createCourseSchema = z.object({
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(["draft", "published", "archived"]),
});

export const updateCourseSchema = createCourseSchema.extend({
  courseId: uuidSchema,
});

export const assignTeacherSchema = z.object({
  courseId: uuidSchema,
  teacherId: uuidSchema,
});

export const enrollLearnerSchema = z.object({
  courseId: uuidSchema,
  learnerId: uuidSchema,
});

export const upsertLectureSchema = z.object({
  courseId: uuidSchema,
  lectureId: uuidSchema.optional(),
  title: z.string().trim().min(3).max(255),
  summary: z.string().trim().max(2000).optional(),
  markdownContent: z.string().trim().max(100000).optional(),
  estimatedMinutes: z.coerce.number().int().min(1).max(1440).optional(),
  publicationStatus: z.enum(["draft", "published", "archived"]).default("draft"),
});

export const upsertTestSchema = z.object({
  courseId: uuidSchema,
  testId: uuidSchema.optional(),
  lectureId: uuidSchema.optional(),
  title: z.string().trim().min(3).max(255),
  description: z.string().trim().max(4000).optional(),
  instructionsMarkdown: z.string().trim().max(8000).optional(),
  orderIndex: z.coerce.number().int().min(1).optional(),
  maxAttempts: z.coerce.number().int().min(1).max(20),
  gradingMode: z.enum(["automatic", "semi_automatic", "manual"]),
  openQuestionCheckMode: z.enum(["ai", "teacher"]),
  isPublished: z.coerce.boolean().default(false),
});

export const upsertQuestionSchema = z.object({
  testId: uuidSchema,
  questionId: uuidSchema.optional(),
  type: z.enum([
    "single_choice",
    "multiple_choice",
    "ordering",
    "open_text",
    "one_word",
  ]),
  prompt: z.string().trim().min(1),
  points: z.coerce.number().min(0).max(100),
  orderIndex: z.coerce.number().int().min(1),
  optionsJson: z.string().optional(),
  acceptedAnswersJson: z.string().optional(),
});

export const createUserByAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(255),
  email: z.email().max(320),
  password: z.string().min(8).max(128),
  roles: z.array(z.enum(["learner", "teacher", "admin"])).min(1),
});

export const saveAnswerSchema = z.object({
  attemptId: uuidSchema,
  questionId: uuidSchema,
  answerText: z.string().trim().optional(),
  selectedOptionIds: z.array(uuidSchema).optional(),
  orderedOptionIds: z.array(uuidSchema).optional(),
});

export const markLectureProgressSchema = z.object({
  lectureId: uuidSchema,
  status: z.enum(["not_started", "in_progress", "completed"]),
  progressPercent: z.coerce.number().int().min(0).max(100),
});
