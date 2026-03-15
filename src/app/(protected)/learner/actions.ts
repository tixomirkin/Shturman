"use server";

import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";

import { and, asc, count, eq, gt, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  courseContentOrder,
  courseEnrollments,
  courses,
  lectureFiles,
  lectureProgress,
  lectures,
  questionOptions,
  testAnswers,
  testAttempts,
  testQuestions,
  tests,
  users,
} from "@/db/schema";
import { verifyPassword, hashPassword } from "@/lib/auth/password";
import {
  ALLOWED_AVATAR_TYPES,
  AVATAR_MAX_SIZE_BYTES,
  AVATAR_UPLOADS_ROOT,
  getAvatarStorageKey,
  resolveAvatarPath,
  sanitizeAvatarFileName,
} from "@/lib/user-avatars";
import { gradeQuestion } from "@/lib/lms/grading";
import { requireCourseLearnerAccess, requireLearnerUser, requireUser } from "@/lib/lms/guards";
import type {
  ActionResult,
  LectureFileItem,
  LearnerCourseCard,
  LearnerCourseDetails,
  LearnerNextBlock,
} from "@/lib/lms/types";
import {
  changePasswordSchema,
  markLectureProgressSchema,
  saveAnswerSchema,
  updateProfileSchema,
  uuidSchema,
} from "@/lib/lms/validators";

export async function getLearnerCourses(): Promise<LearnerCourseCard[]> {
  const user = await requireLearnerUser();

  const rows = await db
    .select({
      enrollmentId: courseEnrollments.id,
      courseId: courses.id,
      courseSlug: courses.slug,
      courseTitle: courses.title,
      courseDescription: courses.description,
      progressPercent: courseEnrollments.progressPercent,
      enrollmentStatus: courseEnrollments.status,
    })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courses.id, courseEnrollments.courseId))
    .where(
      and(
        eq(courseEnrollments.learnerId, user.id),
        inArray(courseEnrollments.status, ["active", "completed"])
      )
    )
    .orderBy(courses.title);

  return rows;
}

export async function getLearnerCourseDetails(courseId: string): Promise<LearnerCourseDetails | null> {
  const parsedCourseId = uuidSchema.safeParse(courseId);

  if (!parsedCourseId.success) {
    return null;
  }

  const { user, enrollment } = await requireCourseLearnerAccess(parsedCourseId.data);

  const [course] = await db
    .select({ id: courses.id, title: courses.title, description: courses.description })
    .from(courses)
    .where(eq(courses.id, parsedCourseId.data))
    .limit(1);

  if (!course) {
    return null;
  }

  const lectureRows = await db
    .select({
      id: lectures.id,
      title: lectures.title,
      summary: lectures.summary,
      orderIndex: courseContentOrder.orderIndex,
      progressStatus: lectureProgress.status,
      progressPercent: lectureProgress.progressPercent,
    })
    .from(lectures)
    .innerJoin(
      courseContentOrder,
      and(eq(courseContentOrder.lectureId, lectures.id), eq(courseContentOrder.courseId, lectures.courseId))
    )
    .leftJoin(
      lectureProgress,
      and(
        eq(lectureProgress.lectureId, lectures.id),
        eq(lectureProgress.learnerId, user.id),
        eq(lectureProgress.courseEnrollmentId, enrollment.id)
      )
    )
    .where(and(eq(lectures.courseId, parsedCourseId.data), eq(lectures.publicationStatus, "published")))
    .orderBy(courseContentOrder.orderIndex);

  const testsRows = await db
    .select({
      id: tests.id,
      title: tests.title,
      description: tests.description,
      orderIndex: courseContentOrder.orderIndex,
      maxAttempts: tests.maxAttempts,
    })
    .from(tests)
    .innerJoin(
      courseContentOrder,
      and(eq(courseContentOrder.testId, tests.id), eq(courseContentOrder.courseId, tests.courseId))
    )
    .where(and(eq(tests.courseId, parsedCourseId.data), eq(tests.isPublished, true)))
    .orderBy(courseContentOrder.orderIndex);

  const testsWithAttempts = await Promise.all(
    testsRows.map(async (test) => {
      const [attemptsCount] = await db
        .select({ count: count() })
        .from(testAttempts)
        .where(and(eq(testAttempts.testId, test.id), eq(testAttempts.learnerId, user.id)));

      const attemptsUsed = Number(attemptsCount?.count ?? 0);

      return {
        ...test,
        attemptsUsed,
        canStartAttempt: attemptsUsed < test.maxAttempts,
      };
    })
  );

  const lectureMap = new Map(
    lectureRows.map((lecture) => [
      lecture.id,
      {
        id: lecture.id,
        type: "lecture" as const,
        orderIndex: lecture.orderIndex,
        title: lecture.title,
        summary: lecture.summary,
        progressStatus: lecture.progressStatus ?? "not_started",
        progressPercent: lecture.progressPercent ?? 0,
      },
    ])
  );

  const testMap = new Map(
    testsWithAttempts.map((test) => [
      test.id,
      {
        id: test.id,
        type: "test" as const,
        orderIndex: test.orderIndex,
        title: test.title,
        description: test.description,
        maxAttempts: test.maxAttempts,
        attemptsUsed: test.attemptsUsed,
        canStartAttempt: test.canStartAttempt,
      },
    ])
  );

  const contentRows = await db
    .select({
      itemType: courseContentOrder.itemType,
      lectureId: courseContentOrder.lectureId,
      testId: courseContentOrder.testId,
      orderIndex: courseContentOrder.orderIndex,
    })
    .from(courseContentOrder)
    .where(eq(courseContentOrder.courseId, parsedCourseId.data))
    .orderBy(courseContentOrder.orderIndex);

  const contentBlocks = contentRows
    .map((row) => {
      if (row.itemType === "lecture" && row.lectureId) {
        return lectureMap.get(row.lectureId) ?? null;
      }

      if (row.itemType === "test" && row.testId) {
        return testMap.get(row.testId) ?? null;
      }

      return null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return {
    enrollmentId: enrollment.id,
    courseId: course.id,
    courseTitle: course.title,
    courseDescription: course.description,
    enrollmentStatus: enrollment.status,
    progressPercent: enrollment.progressPercent,
    contentBlocks,
  };
}

export async function getLearnerLectureDetails(courseId: string, lectureId: string) {
  const parsedCourseId = uuidSchema.safeParse(courseId);
  const parsedLectureId = uuidSchema.safeParse(lectureId);

  if (!parsedCourseId.success || !parsedLectureId.success) {
    return null;
  }

  const { user, enrollment } = await requireCourseLearnerAccess(parsedCourseId.data);

  const lecture = await db
    .select({
      id: lectures.id,
      courseId: lectures.courseId,
      title: lectures.title,
      summary: lectures.summary,
      markdownContent: lectures.markdownContent,
      orderIndex: lectures.orderIndex,
      progressStatus: lectureProgress.status,
      progressPercent: lectureProgress.progressPercent,
    })
    .from(lectures)
    .innerJoin(
      courseContentOrder,
      and(eq(courseContentOrder.lectureId, lectures.id), eq(courseContentOrder.courseId, lectures.courseId))
    )
    .leftJoin(
      lectureProgress,
      and(
        eq(lectureProgress.lectureId, lectures.id),
        eq(lectureProgress.learnerId, user.id),
        eq(lectureProgress.courseEnrollmentId, enrollment.id)
      )
    )
    .where(
      and(
        eq(lectures.id, parsedLectureId.data),
        eq(lectures.courseId, parsedCourseId.data),
        eq(lectures.publicationStatus, "published")
      )
    )
    .limit(1);

  if (!lecture[0]) {
    return null;
  }

  const files = await db
    .select({
      id: lectureFiles.id,
      fileName: lectureFiles.fileName,
      sizeBytes: lectureFiles.sizeBytes,
      mimeType: lectureFiles.mimeType,
      createdAt: lectureFiles.createdAt,
    })
    .from(lectureFiles)
    .where(eq(lectureFiles.lectureId, lecture[0].id))
    .orderBy(asc(lectureFiles.createdAt));

  const upcomingBlocks = await db
    .select({
      itemType: courseContentOrder.itemType,
      lectureId: courseContentOrder.lectureId,
      testId: courseContentOrder.testId,
      lectureTitle: lectures.title,
      testTitle: tests.title,
      lectureStatus: lectures.publicationStatus,
      testPublished: tests.isPublished,
    })
    .from(courseContentOrder)
    .leftJoin(lectures, eq(lectures.id, courseContentOrder.lectureId))
    .leftJoin(tests, eq(tests.id, courseContentOrder.testId))
    .where(
      and(
        eq(courseContentOrder.courseId, parsedCourseId.data),
        gt(courseContentOrder.orderIndex, lecture[0].orderIndex)
      )
    )
    .orderBy(asc(courseContentOrder.orderIndex));

  let nextBlock: LearnerNextBlock | null = null;

  for (const block of upcomingBlocks) {
    if (block.itemType === "lecture" && block.lectureId && block.lectureStatus === "published") {
      nextBlock = {
        id: block.lectureId,
        type: "lecture",
        title: block.lectureTitle ?? "Следующая лекция",
        href: `/learner/courses/${parsedCourseId.data}/lectures/${block.lectureId}`,
      };
      break;
    }

    if (block.itemType === "test" && block.testId && block.testPublished) {
      nextBlock = {
        id: block.testId,
        type: "test",
        title: block.testTitle ?? "Следующий тест",
        href: `/learner/tests/${block.testId}`,
      };
      break;
    }
  }

  return {
    lecture: {
      ...lecture[0],
      progressStatus: lecture[0].progressStatus ?? "not_started",
      progressPercent: lecture[0].progressPercent ?? 0,
      files: files satisfies LectureFileItem[],
    },
    nextBlock,
  };
}

export async function markLectureProgress(
  lectureId: string,
  status: "not_started" | "in_progress" | "completed",
  progressPercent: number
): Promise<ActionResult> {
  const parsed = markLectureProgressSchema.safeParse({ lectureId, status, progressPercent });

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные прогресса" };
  }

  const user = await requireLearnerUser();

  const lecture = await db.query.lectures.findFirst({
    where: eq(lectures.id, parsed.data.lectureId),
  });

  if (!lecture) {
    return { ok: false, message: "Лекция не найдена" };
  }

  const enrollment = await db.query.courseEnrollments.findFirst({
    where: and(
      eq(courseEnrollments.courseId, lecture.courseId),
      eq(courseEnrollments.learnerId, user.id),
      inArray(courseEnrollments.status, ["active", "completed"])
    ),
  });

  if (!enrollment) {
    return { ok: false, message: "Нет доступа к курсу" };
  }

  const now = new Date();

  await db
    .insert(lectureProgress)
    .values({
      lectureId: lecture.id,
      learnerId: user.id,
      courseEnrollmentId: enrollment.id,
      status: parsed.data.status,
      progressPercent: parsed.data.progressPercent,
      startedAt: parsed.data.status !== "not_started" ? now : null,
      completedAt: parsed.data.status === "completed" ? now : null,
      lastViewedAt: now,
    })
    .onConflictDoUpdate({
      target: [lectureProgress.lectureId, lectureProgress.learnerId],
      set: {
        status: parsed.data.status,
        progressPercent: parsed.data.progressPercent,
        completedAt: parsed.data.status === "completed" ? now : null,
        lastViewedAt: now,
        updatedAt: now,
      },
    });

  const progressStats = await db
    .select({
      avgProgress: sql<number>`coalesce(avg(${lectureProgress.progressPercent}), 0)::float`,
    })
    .from(lectureProgress)
    .innerJoin(lectures, eq(lectures.id, lectureProgress.lectureId))
    .where(
      and(eq(lectureProgress.learnerId, user.id), eq(lectureProgress.courseEnrollmentId, enrollment.id), eq(lectures.courseId, lecture.courseId))
    );

  const averageProgress = Math.max(0, Math.min(100, Math.round(progressStats[0]?.avgProgress ?? 0)));

  await db
    .update(courseEnrollments)
    .set({
      progressPercent: averageProgress,
      status: averageProgress === 100 ? "completed" : "active",
      completedAt: averageProgress === 100 ? now : null,
    })
    .where(eq(courseEnrollments.id, enrollment.id));

  revalidatePath(`/learner/courses/${lecture.courseId}`);
  revalidatePath("/learner/courses");

  return { ok: true, message: "Прогресс обновлен" };
}

export async function startTestAttempt(testId: string): Promise<{ ok: boolean; message: string; attemptId?: string }> {
  const parsedTestId = uuidSchema.safeParse(testId);

  if (!parsedTestId.success) {
    return { ok: false, message: "Некорректный идентификатор теста" };
  }

  const user = await requireLearnerUser();

  const test = await db.query.tests.findFirst({
    where: and(eq(tests.id, parsedTestId.data), eq(tests.isPublished, true)),
  });

  if (!test) {
    return { ok: false, message: "Тест недоступен" };
  }

  const enrollment = await db.query.courseEnrollments.findFirst({
    where: and(
      eq(courseEnrollments.courseId, test.courseId),
      eq(courseEnrollments.learnerId, user.id),
      inArray(courseEnrollments.status, ["active", "completed"])
    ),
  });

  if (!enrollment) {
    return { ok: false, message: "Вы не зачислены на курс" };
  }

  const [attemptsCount] = await db
    .select({ count: count() })
    .from(testAttempts)
    .where(and(eq(testAttempts.testId, test.id), eq(testAttempts.learnerId, user.id)));

  const attemptsUsed = Number(attemptsCount?.count ?? 0);

  if (attemptsUsed >= test.maxAttempts) {
    return { ok: false, message: "Достигнут лимит попыток" };
  }

  const [createdAttempt] = await db
    .insert(testAttempts)
    .values({
      testId: test.id,
      learnerId: user.id,
      courseEnrollmentId: enrollment.id,
      attemptNumber: attemptsUsed + 1,
      status: "in_progress",
    })
    .returning({ id: testAttempts.id });

  revalidatePath(`/learner/tests/${test.id}`);

  return { ok: true, message: "Попытка создана", attemptId: createdAttempt.id };
}

export async function saveTestAnswer(input: {
  attemptId: string;
  questionId: string;
  answerText?: string;
  selectedOptionIds?: string[];
  orderedOptionIds?: string[];
}): Promise<ActionResult> {
  const parsed = saveAnswerSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректный ответ" };
  }

  const user = await requireLearnerUser();

  const attempt = await db.query.testAttempts.findFirst({
    where: and(
      eq(testAttempts.id, parsed.data.attemptId),
      eq(testAttempts.learnerId, user.id),
      eq(testAttempts.status, "in_progress")
    ),
  });

  if (!attempt) {
    return { ok: false, message: "Попытка не найдена или уже завершена" };
  }

  const question = await db.query.testQuestions.findFirst({
    where: and(eq(testQuestions.id, parsed.data.questionId), eq(testQuestions.testId, attempt.testId)),
  });

  if (!question) {
    return { ok: false, message: "Вопрос не найден" };
  }

  const options = await db
    .select()
    .from(questionOptions)
    .where(eq(questionOptions.questionId, question.id));

  const grading = gradeQuestion({
    question,
    options,
    answerText: parsed.data.answerText,
    selectedOptionIds: parsed.data.selectedOptionIds,
    orderedOptionIds: parsed.data.orderedOptionIds,
  });

  const now = new Date();

  await db
    .insert(testAnswers)
    .values({
      attemptId: attempt.id,
      questionId: question.id,
      answerText: parsed.data.answerText ?? null,
      selectedOptionIds: parsed.data.selectedOptionIds ?? [],
      orderedOptionIds: parsed.data.orderedOptionIds ?? [],
      autoScore: grading.autoScore.toFixed(2),
      finalScore: grading.autoScore.toFixed(2),
      gradingStatus: grading.gradingStatus,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [testAnswers.attemptId, testAnswers.questionId],
      set: {
        answerText: parsed.data.answerText ?? null,
        selectedOptionIds: parsed.data.selectedOptionIds ?? [],
        orderedOptionIds: parsed.data.orderedOptionIds ?? [],
        autoScore: grading.autoScore.toFixed(2),
        finalScore: grading.autoScore.toFixed(2),
        gradingStatus: grading.gradingStatus,
        updatedAt: now,
      },
    });

  return { ok: true, message: "Ответ сохранен" };
}

export async function submitTestAttempt(attemptId: string): Promise<ActionResult> {
  const parsedAttemptId = uuidSchema.safeParse(attemptId);

  if (!parsedAttemptId.success) {
    return { ok: false, message: "Некорректная попытка" };
  }

  const user = await requireLearnerUser();

  const attempt = await db.query.testAttempts.findFirst({
    where: and(
      eq(testAttempts.id, parsedAttemptId.data),
      eq(testAttempts.learnerId, user.id),
      eq(testAttempts.status, "in_progress")
    ),
  });

  if (!attempt) {
    return { ok: false, message: "Попытка недоступна" };
  }

  const answers = await db
    .select({ finalScore: testAnswers.finalScore, gradingStatus: testAnswers.gradingStatus })
    .from(testAnswers)
    .where(eq(testAnswers.attemptId, attempt.id));

  const autoScore = answers.reduce((acc, item) => acc + Number(item.finalScore ?? 0), 0);
  const hasPending = answers.some((item) => item.gradingStatus === "pending");
  const now = new Date();

  await db
    .update(testAttempts)
    .set({
      status: hasPending ? "submitted" : "graded",
      submittedAt: now,
      gradedAt: hasPending ? null : now,
      autoScore: autoScore.toFixed(2),
      finalScore: autoScore.toFixed(2),
      manualScore: "0.00",
      updatedAt: now,
    })
    .where(eq(testAttempts.id, attempt.id));

  revalidatePath(`/learner/tests/${attempt.testId}`);
  revalidatePath("/staff/monitoring");
  revalidatePath("/staff/review");

  return {
    ok: true,
    message: hasPending
      ? "Попытка отправлена. Открытые ответы ждут проверки преподавателя."
      : "Попытка завершена и оценена автоматически.",
  };
}

export async function updateMyProfile(input: { fullName: string; email: string }): Promise<ActionResult> {
  const parsed = updateProfileSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные профиля" };
  }

  const user = await requireUser();

  const existingUser = await db.query.users.findFirst({
    where: and(sql`lower(${users.email}) = lower(${parsed.data.email})`, sql`${users.id} <> ${user.id}`),
  });

  if (existingUser) {
    return { ok: false, message: "Email уже используется" };
  }

  await db
    .update(users)
    .set({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  revalidatePath("/profile");
  revalidatePath("/learner/profile");
  revalidatePath("/staff/profile");

  return { ok: true, message: "Профиль обновлен" };
}

export async function uploadMyAvatar(formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const uploadedFile = formData.get("avatar");

  if (!(uploadedFile instanceof File) || uploadedFile.size === 0) {
    return { ok: false, message: "Выберите изображение для загрузки" };
  }

  if (!ALLOWED_AVATAR_TYPES.has(uploadedFile.type)) {
    return { ok: false, message: "Допустимы JPG, PNG, WEBP и GIF" };
  }

  if (uploadedFile.size > AVATAR_MAX_SIZE_BYTES) {
    return { ok: false, message: "Размер аватарки не должен превышать 5 МБ" };
  }

  const currentUser = await db.query.users.findFirst({
    where: eq(users.id, user.id),
    columns: {
      avatarUrl: true,
    },
  });

  const safeName = sanitizeAvatarFileName(uploadedFile.name);
  const storageKey = getAvatarStorageKey(user.id, `${Date.now()}-${randomUUID()}-${safeName}`);

  await mkdir(AVATAR_UPLOADS_ROOT, { recursive: true });
  await mkdir(resolveAvatarPath(user.id), { recursive: true });
  await writeFile(resolveAvatarPath(storageKey), Buffer.from(await uploadedFile.arrayBuffer()));

  await db
    .update(users)
    .set({
      avatarUrl: storageKey,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  if (currentUser?.avatarUrl && currentUser.avatarUrl !== storageKey) {
    await unlink(resolveAvatarPath(currentUser.avatarUrl)).catch(() => undefined);
  }

  revalidatePath("/profile");
  revalidatePath("/learner/profile");
  revalidatePath("/staff/profile");

  return { ok: true, message: "Аватар обновлен" };
}

export async function changeMyPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Некорректные данные" };
  }

  const user = await requireUser();

  const userRecord = await db.query.users.findFirst({
    where: eq(users.id, user.id),
  });

  if (!userRecord?.passwordHash) {
    return { ok: false, message: "Смена пароля недоступна для этого аккаунта" };
  }

  const isValidCurrentPassword = await verifyPassword(parsed.data.currentPassword, userRecord.passwordHash);

  if (!isValidCurrentPassword) {
    return { ok: false, message: "Текущий пароль неверный" };
  }

  const newHash = await hashPassword(parsed.data.newPassword);

  await db
    .update(users)
    .set({ passwordHash: newHash, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  return { ok: true, message: "Пароль обновлен" };
}
