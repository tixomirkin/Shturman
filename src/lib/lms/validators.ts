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
  isPublished: z.coerce.boolean().default(false),
});

const questionTypeSchema = z.enum([
  "single_choice",
  "multiple_choice",
  "ordering",
  "number",
  "open_text",
  "one_word",
]);

const questionOptionSchema = z.object({
  id: uuidSchema.optional(),
  label: z.string().trim().min(1).max(1000),
  isCorrect: z.coerce.boolean().optional().default(false),
});

export const upsertQuestionSchema = z
  .object({
    testId: uuidSchema,
    questionId: uuidSchema.optional(),
    type: questionTypeSchema,
    prompt: z.string().trim().min(1),
    points: z.coerce.number().min(0).max(100),
    orderIndex: z.coerce.number().int().min(1),
    checkMode: z.enum(["simple", "ai", "manual"]).optional(),
    options: z.array(questionOptionSchema).optional().default([]),
    acceptedAnswers: z.array(z.string().trim().min(1).max(200)).optional().default([]),
    caseSensitive: z.coerce.boolean().optional().default(false),
    aiRubric: z.string().trim().max(6000).optional(),
    numberTolerance: z.coerce.number().min(0).max(1000000).optional(),
  })
  .superRefine((data, ctx) => {
    const optionTypes = new Set(["single_choice", "multiple_choice", "ordering"]);
    const textualTypes = new Set(["number", "open_text", "one_word"]);

    if (optionTypes.has(data.type)) {
      if (!data.options || data.options.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "Для вопросов с вариантами нужно минимум два варианта ответа",
        });
      }

      if (data.type === "single_choice") {
        const correctCount = data.options.filter((option) => option.isCorrect).length;

        if (correctCount !== 1) {
          ctx.addIssue({
            code: "custom",
            path: ["options"],
            message: "Для single_choice должен быть ровно один правильный вариант",
          });
        }
      }

      if (data.type === "multiple_choice") {
        const correctCount = data.options.filter((option) => option.isCorrect).length;

        if (correctCount < 1) {
          ctx.addIssue({
            code: "custom",
            path: ["options"],
            message: "Для multiple_choice должен быть хотя бы один правильный вариант",
          });
        }
      }

      if (data.type === "ordering") {
        if (data.options.some((option) => option.label.length === 0)) {
          ctx.addIssue({
            code: "custom",
            path: ["options"],
            message: "Элементы порядка не могут быть пустыми",
          });
        }
      }
    }

    if (textualTypes.has(data.type)) {
      const mode = data.checkMode ?? "simple";

      if ((data.type === "one_word" || data.type === "number") && mode === "simple" && data.acceptedAnswers.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["acceptedAnswers"],
          message: "Для simple-проверки нужно указать хотя бы один правильный ответ",
        });
      }

      if (mode === "ai" && (!data.aiRubric || data.aiRubric.length < 10)) {
        ctx.addIssue({
          code: "custom",
          path: ["aiRubric"],
          message: "Для AI-проверки нужно описать критерии оценки (минимум 10 символов)",
        });
      }
    }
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
