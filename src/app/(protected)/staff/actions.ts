"use server";

import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

import { and, asc, count, desc, eq, ilike, inArray, notInArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  courseContentOrder,
  courseEnrollments,
  courseTeachers,
  courses,
  lectureFiles,
  lectureProgress,
  lectures,
  questionOptions,
  testAnswers,
  testAttempts,
  testQuestions,
  tests,
  userRoles,
  users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { requireAdminUser, requireCourseStaffAccess, requireStaffUser } from "@/lib/lms/guards";
import {
  LECTURE_FILE_MAX_SIZE_BYTES,
  LECTURE_FILES_ROOT,
  getLectureFileStorageKey,
  resolveLectureFilePath,
  sanitizeLectureFileName,
} from "@/lib/lms/lecture-files";
import { isAdmin } from "@/lib/lms/permissions";
import type {
  ActionResult,
  CoursePerformanceReport,
  CourseContentBlock,
  LectureFileItem,
  MonitoringCourseSummary,
  StaffCourseCard,
  UserRole,
} from "@/lib/lms/types";
import {
  assignTeacherSchema,
  createCourseSchema,
  createUserByAdminSchema,
  enrollLearnerSchema,
  upsertLectureSchema,
  upsertQuestionSchema,
  upsertTestSchema,
  updateCourseSchema,
  uuidSchema,
} from "@/lib/lms/validators";

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9а-яё\s-]/gi, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 120);
}

async function canAccessCourseByRole(courseId: string) {
  const user = await requireStaffUser();

  if (isAdmin(user)) {
    return user;
  }

  await requireCourseStaffAccess(courseId);
  return user;
}

async function ensureStaffAccessToAttempt(attemptId: string) {
  const user = await requireStaffUser();

  const attempt = await db
    .select({
      id: testAttempts.id,
      testId: testAttempts.testId,
      status: testAttempts.status,
      learnerId: testAttempts.learnerId,
      courseId: tests.courseId,
    })
    .from(testAttempts)
    .innerJoin(tests, eq(tests.id, testAttempts.testId))
    .where(eq(testAttempts.id, attemptId))
    .limit(1);

  const data = attempt[0];

  if (!data) {
    return null;
  }

  if (!isAdmin(user)) {
    await requireCourseStaffAccess(data.courseId);
  }

  return { user, attempt: data };
}

export async function getStaffCourses(): Promise<StaffCourseCard[]> {
  const user = await requireStaffUser();

  const baseQuery = db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      description: courses.description,
      status: courses.status,
    })
    .from(courses);

  const rows = isAdmin(user)
    ? await baseQuery.orderBy(courses.updatedAt)
    : await baseQuery
        .innerJoin(courseTeachers, eq(courseTeachers.courseId, courses.id))
        .where(eq(courseTeachers.teacherId, user.id))
        .orderBy(courses.updatedAt);

  return Promise.all(
    rows.map(async (row) => {
      const [learnersCount] = await db
        .select({ count: count() })
        .from(courseEnrollments)
        .where(eq(courseEnrollments.courseId, row.id));

      const [teachersCount] = await db
        .select({ count: count() })
        .from(courseTeachers)
        .where(eq(courseTeachers.courseId, row.id));

      return {
        ...row,
        learnersCount: Number(learnersCount?.count ?? 0),
        teachersCount: Number(teachersCount?.count ?? 0),
      };
    })
  );
}

export async function createCourse(input: {
  title: string;
  description?: string;
  status: "draft" | "published" | "archived";
}): Promise<{ ok: boolean; message: string; courseId?: string }> {
  const parsed = createCourseSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные курса" };
  }

  const user = await requireAdminUser();
  const baseSlug = slugify(parsed.data.title) || "course";
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const existing = await db.query.courses.findFirst({ where: eq(courses.slug, slug) });

    if (!existing) {
      break;
    }

    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }

  const [createdCourse] = await db
    .insert(courses)
    .values({
      title: parsed.data.title,
      slug,
      description: parsed.data.description ?? null,
      status: parsed.data.status,
      createdBy: user.id,
    })
    .returning({ id: courses.id });

  revalidatePath("/staff/courses");

  return { ok: true, message: "Курс создан", courseId: createdCourse.id };
}

export async function updateCourse(input: {
  courseId: string;
  title: string;
  description?: string;
  status: "draft" | "published" | "archived";
}): Promise<ActionResult> {
  const parsed = updateCourseSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные" };
  }

  await canAccessCourseByRole(parsed.data.courseId);

  await db
    .update(courses)
    .set({
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      status: parsed.data.status,
      updatedAt: new Date(),
    })
    .where(eq(courses.id, parsed.data.courseId));

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);
  revalidatePath("/staff/courses");

  return { ok: true, message: "Курс обновлен" };
}

export async function assignTeacher(courseId: string, teacherId: string): Promise<ActionResult> {
  const parsed = assignTeacherSchema.safeParse({ courseId, teacherId });

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные" };
  }

  const user = await requireAdminUser();

  await db
    .insert(courseTeachers)
    .values({
      courseId: parsed.data.courseId,
      teacherId: parsed.data.teacherId,
      addedBy: user.id,
    })
    .onConflictDoNothing();

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);

  return { ok: true, message: "Преподаватель назначен" };
}

export async function enrollLearner(courseId: string, learnerId: string): Promise<ActionResult> {
  const parsed = enrollLearnerSchema.safeParse({ courseId, learnerId });

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные" };
  }

  const user = await requireAdminUser();
  const existingEnrollment = await db.query.courseEnrollments.findFirst({
    where: and(
      eq(courseEnrollments.courseId, parsed.data.courseId),
      eq(courseEnrollments.learnerId, parsed.data.learnerId)
    ),
  });

  if (existingEnrollment) {
    if (existingEnrollment.status !== "removed") {
      return { ok: false, message: "Слушатель уже зачислен на курс" };
    }

    await db
      .update(courseEnrollments)
      .set({
        status: "active",
        assignedBy: user.id,
        enrolledAt: new Date(),
        completedAt: null,
      })
      .where(eq(courseEnrollments.id, existingEnrollment.id));
  } else {
    await db
      .insert(courseEnrollments)
      .values({
        courseId: parsed.data.courseId,
        learnerId: parsed.data.learnerId,
        assignedBy: user.id,
        status: "active",
        progressPercent: 0,
      })
      .onConflictDoNothing();
  }

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);
  revalidatePath("/staff/monitoring");
  revalidatePath("/learner/courses");

  return {
    ok: true,
    message: existingEnrollment ? "Слушатель повторно активирован на курсе" : "Слушатель зачислен",
  };
}

export async function unenrollLearner(courseId: string, learnerId: string): Promise<ActionResult> {
  const parsed = enrollLearnerSchema.safeParse({ courseId, learnerId });

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные" };
  }

  await requireAdminUser();

  const enrollment = await db.query.courseEnrollments.findFirst({
    where: and(
      eq(courseEnrollments.courseId, parsed.data.courseId),
      eq(courseEnrollments.learnerId, parsed.data.learnerId)
    ),
  });

  if (!enrollment || enrollment.status === "removed") {
    return { ok: false, message: "Слушатель уже удален с курса" };
  }

  await db
    .update(courseEnrollments)
    .set({
      status: "removed",
      completedAt: null,
    })
    .where(eq(courseEnrollments.id, enrollment.id));

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);
  revalidatePath("/staff/monitoring");
  revalidatePath("/learner/courses");

  return { ok: true, message: "Слушатель удален с курса" };
}

export async function upsertLecture(input: {
  courseId: string;
  lectureId?: string;
  title: string;
  summary?: string;
  markdownContent: string;
  estimatedMinutes?: number;
  publicationStatus?: "draft" | "published" | "archived";
}): Promise<{ ok: boolean; message: string; lectureId?: string }> {
  const parsed = upsertLectureSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные лекции" };
  }

  const user = await canAccessCourseByRole(parsed.data.courseId);
  const now = new Date();

  if (parsed.data.lectureId) {
    const currentLecture = await db.query.lectures.findFirst({
      where: and(eq(lectures.id, parsed.data.lectureId), eq(lectures.courseId, parsed.data.courseId)),
    });

    if (!currentLecture) {
      return { ok: false, message: "Лекция не найдена" };
    }

    await db
      .update(lectures)
      .set({
        title: parsed.data.title,
        summary: parsed.data.summary ?? null,
        markdownContent: parsed.data.markdownContent ?? "",
        orderIndex: currentLecture.orderIndex,
        estimatedMinutes: parsed.data.estimatedMinutes ?? null,
        publicationStatus: parsed.data.publicationStatus,
        updatedBy: user.id,
        updatedAt: now,
      })
      .where(and(eq(lectures.id, parsed.data.lectureId), eq(lectures.courseId, parsed.data.courseId)));

    revalidatePath(`/staff/courses/${parsed.data.courseId}`);
    revalidatePath(`/staff/courses/${parsed.data.courseId}/lectures`);
    revalidatePath(`/staff/courses/${parsed.data.courseId}/lectures/${parsed.data.lectureId}`);

    return { ok: true, message: "Лекция обновлена", lectureId: parsed.data.lectureId };
  }

  const createdLecture = await db.transaction(async (tx) => {
    const [maxOrder] = await tx
      .select({ maxOrder: sql<number>`coalesce(max(${courseContentOrder.orderIndex}), 0)` })
      .from(courseContentOrder)
      .where(eq(courseContentOrder.courseId, parsed.data.courseId));

    const nextOrder = Number(maxOrder?.maxOrder ?? 0) + 1;

    const [created] = await tx
      .insert(lectures)
      .values({
        courseId: parsed.data.courseId,
        title: parsed.data.title,
        summary: parsed.data.summary ?? null,
        markdownContent: parsed.data.markdownContent ?? "",
        orderIndex: nextOrder,
        estimatedMinutes: parsed.data.estimatedMinutes ?? null,
        publicationStatus: parsed.data.publicationStatus,
        createdBy: user.id,
        updatedBy: user.id,
      })
      .returning({ id: lectures.id });

    await tx.insert(courseContentOrder).values({
      courseId: parsed.data.courseId,
      itemType: "lecture",
      lectureId: created.id,
      orderIndex: nextOrder,
    });

    return created;
  });

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);
  revalidatePath(`/staff/courses/${parsed.data.courseId}/lectures`);

  return { ok: true, message: "Лекция создана", lectureId: createdLecture.id };
}

export async function uploadLectureFile(
  courseId: string,
  lectureId: string,
  formData: FormData
): Promise<ActionResult> {
  const parsedCourseId = uuidSchema.safeParse(courseId);
  const parsedLectureId = uuidSchema.safeParse(lectureId);

  if (!parsedCourseId.success || !parsedLectureId.success) {
    return { ok: false, message: "Некорректный идентификатор лекции" };
  }

  const user = await canAccessCourseByRole(parsedCourseId.data);
  const lecture = await db.query.lectures.findFirst({
    where: and(eq(lectures.id, parsedLectureId.data), eq(lectures.courseId, parsedCourseId.data)),
  });

  if (!lecture) {
    return { ok: false, message: "Лекция не найдена" };
  }

  const uploadedFile = formData.get("file");

  if (!(uploadedFile instanceof File) || uploadedFile.size === 0) {
    return { ok: false, message: "Выберите файл для загрузки" };
  }

  if (uploadedFile.size > LECTURE_FILE_MAX_SIZE_BYTES) {
    return { ok: false, message: "Размер файла не должен превышать 20 МБ" };
  }

  const safeName = sanitizeLectureFileName(uploadedFile.name);
  const storageKey = getLectureFileStorageKey(
    parsedLectureId.data,
    `${Date.now()}-${randomUUID()}-${safeName}`
  );

  await mkdir(LECTURE_FILES_ROOT, { recursive: true });
  await mkdir(resolveLectureFilePath(parsedLectureId.data), { recursive: true });
  await writeFile(resolveLectureFilePath(storageKey), Buffer.from(await uploadedFile.arrayBuffer()));

  await db.insert(lectureFiles).values({
    lectureId: lecture.id,
    fileName: uploadedFile.name,
    fileUrl: storageKey,
    mimeType: uploadedFile.type || null,
    sizeBytes: uploadedFile.size,
    uploadedBy: user.id,
  });

  revalidatePath(`/staff/courses/${parsedCourseId.data}/lectures/${parsedLectureId.data}`);
  revalidatePath(`/learner/courses/${parsedCourseId.data}/lectures/${parsedLectureId.data}`);

  return { ok: true, message: "Файл загружен" };
}

export async function deleteLectureFile(
  courseId: string,
  lectureId: string,
  fileId: string
): Promise<ActionResult> {
  const parsedCourseId = uuidSchema.safeParse(courseId);
  const parsedLectureId = uuidSchema.safeParse(lectureId);
  const parsedFileId = uuidSchema.safeParse(fileId);

  if (!parsedCourseId.success || !parsedLectureId.success || !parsedFileId.success) {
    return { ok: false, message: "Некорректные данные файла" };
  }

  await canAccessCourseByRole(parsedCourseId.data);

  const file = await db
    .select({
      id: lectureFiles.id,
      fileUrl: lectureFiles.fileUrl,
    })
    .from(lectureFiles)
    .innerJoin(lectures, eq(lectures.id, lectureFiles.lectureId))
    .where(
      and(
        eq(lectureFiles.id, parsedFileId.data),
        eq(lectureFiles.lectureId, parsedLectureId.data),
        eq(lectures.courseId, parsedCourseId.data)
      )
    )
    .limit(1);

  const data = file[0];

  if (!data) {
    return { ok: false, message: "Файл не найден" };
  }

  await db.delete(lectureFiles).where(eq(lectureFiles.id, data.id));

  if (!/^https?:\/\//i.test(data.fileUrl)) {
    await unlink(resolveLectureFilePath(data.fileUrl)).catch(() => undefined);
  }

  revalidatePath(`/staff/courses/${parsedCourseId.data}/lectures/${parsedLectureId.data}`);
  revalidatePath(`/learner/courses/${parsedCourseId.data}/lectures/${parsedLectureId.data}`);

  return { ok: true, message: "Файл удален" };
}

export async function upsertTest(input: {
  courseId: string;
  testId?: string;
  lectureId?: string;
  title: string;
  description?: string;
  instructionsMarkdown?: string;
  orderIndex?: number;
  maxAttempts: number;
  isPublished?: boolean;
}): Promise<{ ok: boolean; message: string; testId?: string }> {
  const parsed = upsertTestSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные теста" };
  }

  const user = await canAccessCourseByRole(parsed.data.courseId);
  const now = new Date();

  if (parsed.data.testId) {
    const currentTest = await db.query.tests.findFirst({
      where: and(eq(tests.id, parsed.data.testId), eq(tests.courseId, parsed.data.courseId)),
    });

    if (!currentTest) {
      return { ok: false, message: "Тест не найден" };
    }

    await db
      .update(tests)
      .set({
        lectureId: parsed.data.lectureId ?? null,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        instructionsMarkdown: parsed.data.instructionsMarkdown ?? null,
        orderIndex: currentTest.orderIndex,
        maxAttempts: parsed.data.maxAttempts,
        isPublished: parsed.data.isPublished,
        updatedBy: user.id,
        updatedAt: now,
      })
      .where(and(eq(tests.id, parsed.data.testId), eq(tests.courseId, parsed.data.courseId)));

    revalidatePath(`/staff/courses/${parsed.data.courseId}`);
    revalidatePath(`/staff/courses/${parsed.data.courseId}/tests`);

    return { ok: true, message: "Тест обновлен", testId: parsed.data.testId };
  }

  const createdTest = await db.transaction(async (tx) => {
    const [maxOrder] = await tx
      .select({ maxOrder: sql<number>`coalesce(max(${courseContentOrder.orderIndex}), 0)` })
      .from(courseContentOrder)
      .where(eq(courseContentOrder.courseId, parsed.data.courseId));

    const nextOrder = Number(maxOrder?.maxOrder ?? 0) + 1;

    const [created] = await tx
      .insert(tests)
      .values({
        courseId: parsed.data.courseId,
        lectureId: parsed.data.lectureId ?? null,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        instructionsMarkdown: parsed.data.instructionsMarkdown ?? null,
        orderIndex: nextOrder,
        maxAttempts: parsed.data.maxAttempts,
        isPublished: parsed.data.isPublished,
        createdBy: user.id,
        updatedBy: user.id,
      })
      .returning({ id: tests.id });

    await tx.insert(courseContentOrder).values({
      courseId: parsed.data.courseId,
      itemType: "test",
      testId: created.id,
      orderIndex: nextOrder,
    });

    return created;
  });

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);
  revalidatePath(`/staff/courses/${parsed.data.courseId}/tests`);

  return { ok: true, message: "Тест создан", testId: createdTest.id };
}

export async function upsertQuestion(input: {
  testId: string;
  questionId?: string;
  type: "single_choice" | "multiple_choice" | "ordering" | "number" | "open_text" | "one_word";
  prompt: string;
  points: number;
  orderIndex: number;
  checkMode?: "simple" | "ai" | "manual";
  options?: { id?: string; label: string; isCorrect?: boolean }[];
  acceptedAnswers?: string[];
  caseSensitive?: boolean;
  aiRubric?: string;
  numberTolerance?: number;
}): Promise<ActionResult> {
  const parsed = upsertQuestionSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные вопроса" };
  }

  const test = await db.query.tests.findFirst({ where: eq(tests.id, parsed.data.testId) });

  if (!test) {
    return { ok: false, message: "Тест не найден" };
  }

  await canAccessCourseByRole(test.courseId);

  const now = new Date();
  const mode =
    parsed.data.type === "single_choice" ||
    parsed.data.type === "multiple_choice" ||
    parsed.data.type === "ordering"
      ? "simple"
      : (parsed.data.checkMode ?? "simple");

  let questionId = parsed.data.questionId;

  if (questionId) {
    await db
      .update(testQuestions)
      .set({
        type: parsed.data.type,
        prompt: parsed.data.prompt,
        points: parsed.data.points.toFixed(2),
        orderIndex: parsed.data.orderIndex,
        checkMode: mode,
        acceptedAnswers:
          parsed.data.type === "one_word" || parsed.data.type === "number"
            ? parsed.data.acceptedAnswers
            : [],
        caseSensitive:
          parsed.data.type === "one_word"
            ? parsed.data.caseSensitive ?? false
            : false,
        aiRubric:
          parsed.data.type === "one_word" ||
          parsed.data.type === "number" ||
          parsed.data.type === "open_text"
            ? (parsed.data.aiRubric ?? null)
            : null,
        numberTolerance:
          parsed.data.type === "number" && parsed.data.numberTolerance !== undefined
            ? parsed.data.numberTolerance.toFixed(4)
            : null,
        updatedAt: now,
      })
      .where(and(eq(testQuestions.id, questionId), eq(testQuestions.testId, parsed.data.testId)));
  } else {
    const [createdQuestion] = await db
      .insert(testQuestions)
      .values({
        testId: parsed.data.testId,
        type: parsed.data.type,
        prompt: parsed.data.prompt,
        points: parsed.data.points.toFixed(2),
        orderIndex: parsed.data.orderIndex,
        checkMode: mode,
        acceptedAnswers:
          parsed.data.type === "one_word" || parsed.data.type === "number"
            ? parsed.data.acceptedAnswers
            : [],
        caseSensitive:
          parsed.data.type === "one_word"
            ? parsed.data.caseSensitive ?? false
            : false,
        aiRubric:
          parsed.data.type === "one_word" ||
          parsed.data.type === "number" ||
          parsed.data.type === "open_text"
            ? (parsed.data.aiRubric ?? null)
            : null,
        numberTolerance:
          parsed.data.type === "number" && parsed.data.numberTolerance !== undefined
            ? parsed.data.numberTolerance.toFixed(4)
            : null,
      })
      .returning({ id: testQuestions.id });

    questionId = createdQuestion.id;
  }

  if (!questionId) {
    return { ok: false, message: "Не удалось сохранить вопрос" };
  }

  if (["single_choice", "multiple_choice", "ordering"].includes(parsed.data.type)) {
    const options = parsed.data.options;

    await db.delete(questionOptions).where(eq(questionOptions.questionId, questionId));

    if (options.length > 0) {
      await db.insert(questionOptions).values(
        options.map((option, index) => ({
          questionId,
          label: option.label,
          value: option.label,
          isCorrect: parsed.data.type === "ordering" ? true : Boolean(option.isCorrect),
          orderIndex: index + 1,
        }))
      );
    }
  } else {
    await db.delete(questionOptions).where(eq(questionOptions.questionId, questionId));
  }

  revalidatePath(`/staff/courses/${test.courseId}/tests`);
  revalidatePath(`/staff/courses/${test.courseId}/tests/${parsed.data.testId}`);

  return { ok: true, message: parsed.data.questionId ? "Вопрос обновлен" : "Вопрос добавлен" };
}

export async function getCourseMonitoring(courseId?: string): Promise<MonitoringCourseSummary[]> {
  const user = await requireStaffUser();

  const courseFilter = courseId ? uuidSchema.safeParse(courseId) : null;

  if (courseFilter && !courseFilter.success) {
    return [];
  }

  const availableCourses = isAdmin(user)
    ? await db.select({ id: courses.id, title: courses.title }).from(courses)
    : await db
        .select({ id: courses.id, title: courses.title })
        .from(courses)
        .innerJoin(courseTeachers, eq(courseTeachers.courseId, courses.id))
        .where(eq(courseTeachers.teacherId, user.id));

  const filteredCourses = courseFilter?.success
    ? availableCourses.filter((item) => item.id === courseFilter.data)
    : availableCourses;

  return Promise.all(
    filteredCourses.map(async (course) => {
      const [learnersCount] = await db
        .select({ count: count() })
        .from(courseEnrollments)
        .where(eq(courseEnrollments.courseId, course.id));

      const [completedEnrollments] = await db
        .select({ count: count() })
        .from(courseEnrollments)
        .where(and(eq(courseEnrollments.courseId, course.id), eq(courseEnrollments.status, "completed")));

      const avgProgressRows = await db
        .select({ avgProgress: sql<number>`coalesce(avg(${courseEnrollments.progressPercent}), 0)::float` })
        .from(courseEnrollments)
        .where(eq(courseEnrollments.courseId, course.id));

      const avgScoreRows = await db
        .select({ avgScore: sql<number>`coalesce(avg(${testAttempts.finalScore}), 0)::float` })
        .from(testAttempts)
        .innerJoin(tests, eq(tests.id, testAttempts.testId))
        .where(and(eq(tests.courseId, course.id), eq(testAttempts.status, "graded")));

      return {
        courseId: course.id,
        courseTitle: course.title,
        learnersCount: Number(learnersCount?.count ?? 0),
        completedEnrollments: Number(completedEnrollments?.count ?? 0),
        avgProgressPercent: Math.round(avgProgressRows[0]?.avgProgress ?? 0),
        avgFinalScore: Number((avgScoreRows[0]?.avgScore ?? 0).toFixed(2)),
      };
    })
  );
}

export async function getCoursePerformanceReport(courseId?: string): Promise<CoursePerformanceReport | null> {
  const user = await requireStaffUser();

  const availableCourses = isAdmin(user)
    ? await db.select({ id: courses.id, title: courses.title }).from(courses).orderBy(asc(courses.title))
    : await db
        .select({ id: courses.id, title: courses.title })
        .from(courses)
        .innerJoin(courseTeachers, eq(courseTeachers.courseId, courses.id))
        .where(eq(courseTeachers.teacherId, user.id))
        .orderBy(asc(courses.title));

  const selectedCourseId = courseId ?? availableCourses[0]?.id;

  if (!selectedCourseId) {
    return null;
  }

  const parsedCourseId = uuidSchema.safeParse(selectedCourseId);

  if (!parsedCourseId.success) {
    return null;
  }

  await canAccessCourseByRole(parsedCourseId.data);

  const course = availableCourses.find((item) => item.id === parsedCourseId.data);

  if (!course) {
    return null;
  }

  const [learnersCountRow] = await db
    .select({ count: count() })
    .from(courseEnrollments)
    .where(and(eq(courseEnrollments.courseId, course.id), inArray(courseEnrollments.status, ["active", "completed"])));

  const [completedCountRow] = await db
    .select({ count: count() })
    .from(courseEnrollments)
    .where(and(eq(courseEnrollments.courseId, course.id), eq(courseEnrollments.status, "completed")));

  const avgProgressRows = await db
    .select({ avgProgress: sql<number>`coalesce(avg(${courseEnrollments.progressPercent}), 0)::float` })
    .from(courseEnrollments)
    .where(and(eq(courseEnrollments.courseId, course.id), inArray(courseEnrollments.status, ["active", "completed"])));

  const avgScoreRows = await db
    .select({ avgScore: sql<number>`coalesce(avg(${testAttempts.finalScore}), 0)::float` })
    .from(testAttempts)
    .innerJoin(courseEnrollments, eq(courseEnrollments.id, testAttempts.courseEnrollmentId))
    .innerJoin(tests, eq(tests.id, testAttempts.testId))
    .where(
      and(
        eq(tests.courseId, course.id),
        eq(testAttempts.status, "graded"),
        inArray(courseEnrollments.status, ["active", "completed"])
      )
    );

  const lectureColumns = await db
    .select({
      id: lectures.id,
      title: lectures.title,
      orderIndex: courseContentOrder.orderIndex,
    })
    .from(lectures)
    .innerJoin(
      courseContentOrder,
      and(eq(courseContentOrder.lectureId, lectures.id), eq(courseContentOrder.courseId, lectures.courseId))
    )
    .where(and(eq(lectures.courseId, course.id), eq(lectures.publicationStatus, "published")))
    .orderBy(asc(courseContentOrder.orderIndex));

  const testColumns = await db
    .select({
      id: tests.id,
      title: tests.title,
      orderIndex: courseContentOrder.orderIndex,
      passingScorePercent: tests.passingScorePercent,
    })
    .from(tests)
    .innerJoin(
      courseContentOrder,
      and(eq(courseContentOrder.testId, tests.id), eq(courseContentOrder.courseId, tests.courseId))
    )
    .where(and(eq(tests.courseId, course.id), eq(tests.isPublished, true)))
    .orderBy(asc(courseContentOrder.orderIndex));

  const columns = [
    ...lectureColumns.map((lecture) => ({ ...lecture, type: "lecture" as const })),
    ...testColumns.map((test) => ({ id: test.id, title: test.title, orderIndex: test.orderIndex, type: "test" as const })),
  ]
    .sort((left, right) => left.orderIndex - right.orderIndex);

  const learners = await db
    .select({
      learnerId: users.id,
      fullName: users.fullName,
      email: users.email,
      avatarUrl: users.avatarUrl,
      enrollmentStatus: courseEnrollments.status,
      progressPercent: courseEnrollments.progressPercent,
      enrollmentId: courseEnrollments.id,
    })
    .from(courseEnrollments)
    .innerJoin(users, eq(users.id, courseEnrollments.learnerId))
    .where(and(eq(courseEnrollments.courseId, course.id), inArray(courseEnrollments.status, ["active", "completed"])))
    .orderBy(asc(users.fullName));

  const lectureProgressRows =
    learners.length > 0 && lectureColumns.length > 0
      ? await db
          .select({
            learnerId: lectureProgress.learnerId,
            lectureId: lectureProgress.lectureId,
            status: lectureProgress.status,
          })
          .from(lectureProgress)
          .where(
            and(
              inArray(
                lectureProgress.learnerId,
                learners.map((learner) => learner.learnerId)
              ),
              inArray(
                lectureProgress.lectureId,
                lectureColumns.map((lecture) => lecture.id)
              )
            )
          )
      : [];

  const testAttemptRows =
    learners.length > 0 && testColumns.length > 0
      ? await db
          .select({
            learnerId: testAttempts.learnerId,
            testId: testAttempts.testId,
            status: testAttempts.status,
            finalScore: testAttempts.finalScore,
          })
          .from(testAttempts)
          .where(
            and(
              inArray(
                testAttempts.learnerId,
                learners.map((learner) => learner.learnerId)
              ),
              inArray(
                testAttempts.testId,
                testColumns.map((test) => test.id)
              )
            )
          )
      : [];

  const learnerScoreRows =
    learners.length > 0
      ? await db
          .select({
            learnerId: testAttempts.learnerId,
            avgScore: sql<number>`coalesce(avg(${testAttempts.finalScore}), 0)::float`,
          })
          .from(testAttempts)
          .innerJoin(tests, eq(tests.id, testAttempts.testId))
          .where(
            and(
              eq(tests.courseId, course.id),
              eq(testAttempts.status, "graded"),
              inArray(
                testAttempts.learnerId,
                learners.map((learner) => learner.learnerId)
              )
            )
          )
          .groupBy(testAttempts.learnerId)
      : [];

  const lectureStatusMap = new Map<string, "not_started" | "in_progress" | "completed">();

  for (const row of lectureProgressRows) {
    lectureStatusMap.set(`${row.learnerId}:${row.lectureId}`, row.status);
  }

  const learnerAverageScores = new Map<string, number>();

  for (const row of learnerScoreRows) {
    learnerAverageScores.set(row.learnerId, Number(row.avgScore.toFixed(2)));
  }

  const testMetadata = new Map(
    testColumns.map((test) => [
      test.id,
      { passingScorePercent: test.passingScorePercent ? Number(test.passingScorePercent) : null },
    ])
  );

  const testStatusMap = new Map<string, "not_started" | "submitted" | "failed" | "passed">();

  for (const learner of learners) {
    for (const test of testColumns) {
      const attempts = testAttemptRows.filter(
        (attempt) => attempt.learnerId === learner.learnerId && attempt.testId === test.id
      );

      let status: "not_started" | "submitted" | "failed" | "passed" = "not_started";

      if (attempts.some((attempt) => attempt.status === "submitted")) {
        status = "submitted";
      } else {
        const gradedAttempts = attempts.filter(
          (attempt): attempt is typeof attempt & { finalScore: string } =>
            attempt.status === "graded" && attempt.finalScore !== null
        );

        if (gradedAttempts.length > 0) {
          const bestScore = Math.max(...gradedAttempts.map((attempt) => Number(attempt.finalScore)));
          const passingScorePercent = testMetadata.get(test.id)?.passingScorePercent ?? null;
          status = passingScorePercent === null || bestScore >= passingScorePercent ? "passed" : "failed";
        }
      }

      testStatusMap.set(`${learner.learnerId}:${test.id}`, status);
    }
  }

  return {
    courseId: course.id,
    courseTitle: course.title,
    learnersCount: Number(learnersCountRow?.count ?? 0),
    completedEnrollments: Number(completedCountRow?.count ?? 0),
    avgProgressPercent: Math.round(avgProgressRows[0]?.avgProgress ?? 0),
    avgFinalScore: Number((avgScoreRows[0]?.avgScore ?? 0).toFixed(2)),
    columns,
    learners: learners.map((learner) => ({
      learnerId: learner.learnerId,
      fullName: learner.fullName,
      email: learner.email,
      avatarUrl: learner.avatarUrl ? `/api/avatars/${learner.learnerId}` : null,
      enrollmentStatus: learner.enrollmentStatus,
      progressPercent: learner.progressPercent,
      averageScore: learnerAverageScores.get(learner.learnerId) ?? null,
      lectureStatuses: Object.fromEntries(
        lectureColumns.map((lecture) => [
          lecture.id,
          lectureStatusMap.get(`${learner.learnerId}:${lecture.id}`) ?? "not_started",
        ])
      ),
      testStatuses: Object.fromEntries(
        testColumns.map((test) => [test.id, testStatusMap.get(`${learner.learnerId}:${test.id}`) ?? "not_started"])
      ),
    })),
  };
}

export async function createUserByAdmin(input: {
  fullName: string;
  email: string;
  password: string;
  roles: UserRole[];
}): Promise<ActionResult> {
  const parsed = createUserByAdminSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, message: "Некорректные данные пользователя" };
  }

  const admin = await requireAdminUser();

  const exists = await db.query.users.findFirst({
    where: sql`lower(${users.email}) = lower(${parsed.data.email})`,
  });

  if (exists) {
    return { ok: false, message: "Пользователь с таким email уже существует" };
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const [createdUser] = await db
    .insert(users)
    .values({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      passwordHash,
      isActive: true,
    })
    .returning({ id: users.id });

  await db.insert(userRoles).values(
    parsed.data.roles.map((role) => ({
      userId: createdUser.id,
      role,
      assignedBy: admin.id,
    }))
  );

  revalidatePath("/staff/users");

  return { ok: true, message: "Пользователь создан" };
}

export async function getCourseByIdForStaff(courseId: string) {
  const parsed = uuidSchema.safeParse(courseId);

  if (!parsed.success) {
    return null;
  }

  await canAccessCourseByRole(parsed.data);

  const course = await db.query.courses.findFirst({
    where: eq(courses.id, parsed.data),
  });

  if (!course) {
    return null;
  }

  const teachers = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email, avatarUrl: users.avatarUrl })
    .from(courseTeachers)
    .innerJoin(users, eq(users.id, courseTeachers.teacherId))
    .where(eq(courseTeachers.courseId, course.id));

  const learners = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      avatarUrl: users.avatarUrl,
      status: courseEnrollments.status,
    })
    .from(courseEnrollments)
    .innerJoin(users, eq(users.id, courseEnrollments.learnerId))
    .where(and(eq(courseEnrollments.courseId, course.id), inArray(courseEnrollments.status, ["active", "completed"])));

  return {
    course,
    teachers: teachers.map((teacher) => ({
      ...teacher,
      avatarUrl: teacher.avatarUrl ? `/api/avatars/${teacher.id}` : null,
    })),
    learners: learners.map((learner) => ({
      ...learner,
      avatarUrl: learner.avatarUrl ? `/api/avatars/${learner.id}` : null,
    })),
  };
}

export async function getCourseContentTimeline(courseId: string): Promise<CourseContentBlock[]> {
  const parsed = uuidSchema.safeParse(courseId);

  if (!parsed.success) {
    return [];
  }

  await canAccessCourseByRole(parsed.data);

  const rows = await db
    .select({
      id: sql<string>`coalesce(${courseContentOrder.lectureId}, ${courseContentOrder.testId})`,
      type: courseContentOrder.itemType,
      orderIndex: courseContentOrder.orderIndex,
      lectureTitle: lectures.title,
      testTitle: tests.title,
      lecturePublicationStatus: lectures.publicationStatus,
      testIsPublished: tests.isPublished,
      lectureUpdatedAt: lectures.updatedAt,
      testUpdatedAt: tests.updatedAt,
    })
    .from(courseContentOrder)
    .leftJoin(lectures, eq(lectures.id, courseContentOrder.lectureId))
    .leftJoin(tests, eq(tests.id, courseContentOrder.testId))
    .where(eq(courseContentOrder.courseId, parsed.data))
    .orderBy(courseContentOrder.orderIndex);

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    orderIndex: row.orderIndex,
    title: row.type === "lecture" ? (row.lectureTitle ?? "") : (row.testTitle ?? ""),
    isPublished:
      row.type === "lecture"
        ? row.lecturePublicationStatus === "published"
        : Boolean(row.testIsPublished),
    publicationStatus:
      row.type === "lecture"
        ? (row.lecturePublicationStatus ?? "draft")
        : null,
    updatedAt: row.type === "lecture" ? (row.lectureUpdatedAt ?? new Date()) : (row.testUpdatedAt ?? new Date()),
  }));
}

export async function moveCourseContentBlock(input: {
  courseId: string;
  blockId: string;
  type: "lecture" | "test";
  direction: "up" | "down";
}): Promise<ActionResult> {
  const parsedCourseId = uuidSchema.safeParse(input.courseId);
  const parsedBlockId = uuidSchema.safeParse(input.blockId);

  if (!parsedCourseId.success || !parsedBlockId.success) {
    return { ok: false, message: "Некорректные данные блока" };
  }

  await canAccessCourseByRole(parsedCourseId.data);

  const current = await db.query.courseContentOrder.findFirst({
    where:
      input.type === "lecture"
        ? and(
            eq(courseContentOrder.courseId, parsedCourseId.data),
            eq(courseContentOrder.itemType, "lecture"),
            eq(courseContentOrder.lectureId, parsedBlockId.data)
          )
        : and(
            eq(courseContentOrder.courseId, parsedCourseId.data),
            eq(courseContentOrder.itemType, "test"),
            eq(courseContentOrder.testId, parsedBlockId.data)
          ),
  });

  if (!current) {
    return { ok: false, message: "Блок не найден" };
  }

  const nextIndex = input.direction === "up" ? current.orderIndex - 1 : current.orderIndex + 1;

  if (nextIndex < 1) {
    return { ok: false, message: "Блок уже на верхней позиции" };
  }

  const swapped = await db.query.courseContentOrder.findFirst({
    where: and(eq(courseContentOrder.courseId, parsedCourseId.data), eq(courseContentOrder.orderIndex, nextIndex)),
  });

  await db.transaction(async (tx) => {
    if (swapped) {
      await tx
        .update(courseContentOrder)
        .set({ orderIndex: -1 })
        .where(eq(courseContentOrder.id, current.id));

      await tx
        .update(courseContentOrder)
        .set({ orderIndex: current.orderIndex })
        .where(eq(courseContentOrder.id, swapped.id));

      await tx
        .update(courseContentOrder)
        .set({ orderIndex: nextIndex })
        .where(eq(courseContentOrder.id, current.id));
    } else {
      await tx
        .update(courseContentOrder)
        .set({ orderIndex: nextIndex })
        .where(eq(courseContentOrder.id, current.id));
    }
  });

  revalidatePath(`/staff/courses/${parsedCourseId.data}`);
  return { ok: true, message: "Позиция блока обновлена" };
}

export async function getCourseLecturesForStaff(courseId: string) {
  const parsed = uuidSchema.safeParse(courseId);

  if (!parsed.success) {
    return [];
  }

  await canAccessCourseByRole(parsed.data);

  return db
    .select({
      id: lectures.id,
      title: lectures.title,
      summary: lectures.summary,
      orderIndex: lectures.orderIndex,
      estimatedMinutes: lectures.estimatedMinutes,
      publicationStatus: lectures.publicationStatus,
      updatedAt: lectures.updatedAt,
    })
    .from(lectures)
    .where(eq(lectures.courseId, parsed.data))
    .orderBy(lectures.orderIndex);
}

export async function getLectureByIdForStaff(courseId: string, lectureId: string) {
  const parsedCourseId = uuidSchema.safeParse(courseId);
  const parsedLectureId = uuidSchema.safeParse(lectureId);

  if (!parsedCourseId.success || !parsedLectureId.success) {
    return null;
  }

  await canAccessCourseByRole(parsedCourseId.data);

  const lecture = await db.query.lectures.findFirst({
    where: and(eq(lectures.courseId, parsedCourseId.data), eq(lectures.id, parsedLectureId.data)),
  });

  if (!lecture) {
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
    .where(eq(lectureFiles.lectureId, lecture.id))
    .orderBy(desc(lectureFiles.createdAt));

  return {
    ...lecture,
    files: files satisfies LectureFileItem[],
  };
}

export async function getCourseTestsForStaff(courseId: string) {
  const parsed = uuidSchema.safeParse(courseId);

  if (!parsed.success) {
    return [];
  }

  await canAccessCourseByRole(parsed.data);

  return db
    .select({
      id: tests.id,
      title: tests.title,
      description: tests.description,
      orderIndex: tests.orderIndex,
      isPublished: tests.isPublished,
      maxAttempts: tests.maxAttempts,
      updatedAt: tests.updatedAt,
    })
    .from(tests)
    .where(eq(tests.courseId, parsed.data))
    .orderBy(tests.orderIndex);
}

export async function getTestByIdForStaff(courseId: string, testId: string) {
  const parsedCourseId = uuidSchema.safeParse(courseId);
  const parsedTestId = uuidSchema.safeParse(testId);

  if (!parsedCourseId.success || !parsedTestId.success) {
    return null;
  }

  await canAccessCourseByRole(parsedCourseId.data);

  return db.query.tests.findFirst({
    where: and(eq(tests.courseId, parsedCourseId.data), eq(tests.id, parsedTestId.data)),
  });
}

export async function getTestQuestionsForStaff(testId: string) {
  const parsedTestId = uuidSchema.safeParse(testId);

  if (!parsedTestId.success) {
    return [];
  }

  const test = await db.query.tests.findFirst({
    where: eq(tests.id, parsedTestId.data),
  });

  if (!test) {
    return [];
  }

  await canAccessCourseByRole(test.courseId);

  const questions = await db
    .select({
      id: testQuestions.id,
      testId: testQuestions.testId,
      type: testQuestions.type,
      prompt: testQuestions.prompt,
      points: testQuestions.points,
      orderIndex: testQuestions.orderIndex,
      checkMode: testQuestions.checkMode,
      acceptedAnswers: testQuestions.acceptedAnswers,
      caseSensitive: testQuestions.caseSensitive,
      aiRubric: testQuestions.aiRubric,
      numberTolerance: testQuestions.numberTolerance,
    })
    .from(testQuestions)
    .where(eq(testQuestions.testId, parsedTestId.data))
    .orderBy(testQuestions.orderIndex);

  return Promise.all(
    questions.map(async (question) => {
      const options = await db
        .select({
          id: questionOptions.id,
          label: questionOptions.label,
          isCorrect: questionOptions.isCorrect,
          orderIndex: questionOptions.orderIndex,
        })
        .from(questionOptions)
        .where(eq(questionOptions.questionId, question.id))
        .orderBy(questionOptions.orderIndex);

      return {
        ...question,
        points: Number(question.points),
        numberTolerance:
          question.numberTolerance === null ? null : Number(question.numberTolerance),
        options,
      };
    })
  );
}

export async function deleteQuestion(questionId: string): Promise<ActionResult> {
  const parsedQuestionId = uuidSchema.safeParse(questionId);

  if (!parsedQuestionId.success) {
    return { ok: false, message: "Некорректный вопрос" };
  }

  const question = await db.query.testQuestions.findFirst({
    where: eq(testQuestions.id, parsedQuestionId.data),
  });

  if (!question) {
    return { ok: false, message: "Вопрос не найден" };
  }

  const test = await db.query.tests.findFirst({
    where: eq(tests.id, question.testId),
  });

  if (!test) {
    return { ok: false, message: "Тест не найден" };
  }

  await canAccessCourseByRole(test.courseId);

  await db.delete(testQuestions).where(eq(testQuestions.id, parsedQuestionId.data));

  revalidatePath(`/staff/courses/${test.courseId}/tests`);
  revalidatePath(`/staff/courses/${test.courseId}/tests/${test.id}`);

  return { ok: true, message: "Вопрос удален" };
}

export async function reorderQuestion(input: {
  testId: string;
  questionId: string;
  direction: "up" | "down";
}): Promise<ActionResult> {
  const parsedTestId = uuidSchema.safeParse(input.testId);
  const parsedQuestionId = uuidSchema.safeParse(input.questionId);

  if (!parsedTestId.success || !parsedQuestionId.success) {
    return { ok: false, message: "Некорректные данные вопроса" };
  }

  const test = await db.query.tests.findFirst({
    where: eq(tests.id, parsedTestId.data),
  });

  if (!test) {
    return { ok: false, message: "Тест не найден" };
  }

  await canAccessCourseByRole(test.courseId);

  const current = await db.query.testQuestions.findFirst({
    where: and(eq(testQuestions.id, parsedQuestionId.data), eq(testQuestions.testId, parsedTestId.data)),
  });

  if (!current) {
    return { ok: false, message: "Вопрос не найден" };
  }

  const nextIndex = input.direction === "up" ? current.orderIndex - 1 : current.orderIndex + 1;

  if (nextIndex < 1) {
    return { ok: false, message: "Вопрос уже на верхней позиции" };
  }

  const swapped = await db.query.testQuestions.findFirst({
    where: and(eq(testQuestions.testId, parsedTestId.data), eq(testQuestions.orderIndex, nextIndex)),
  });

  await db.transaction(async (tx) => {
    if (swapped) {
      await tx
        .update(testQuestions)
        .set({ orderIndex: -1, updatedAt: new Date() })
        .where(eq(testQuestions.id, current.id));

      await tx
        .update(testQuestions)
        .set({ orderIndex: current.orderIndex, updatedAt: new Date() })
        .where(eq(testQuestions.id, swapped.id));

      await tx
        .update(testQuestions)
        .set({ orderIndex: nextIndex, updatedAt: new Date() })
        .where(eq(testQuestions.id, current.id));
    } else {
      await tx
        .update(testQuestions)
        .set({ orderIndex: nextIndex, updatedAt: new Date() })
        .where(eq(testQuestions.id, current.id));
    }
  });

  revalidatePath(`/staff/courses/${test.courseId}/tests/${parsedTestId.data}`);

  return { ok: true, message: "Порядок вопросов обновлен" };
}

export async function getUsersForAdmin() {
  await requireAdminUser();

  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      isActive: users.isActive,
      createdAt: users.createdAt,
      role: userRoles.role,
    })
    .from(users)
    .leftJoin(userRoles, eq(userRoles.userId, users.id))
    .orderBy(users.fullName);
}

export async function getAssignableUsersForAdmin() {
  await requireAdminUser();

  const allUsers = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email, role: userRoles.role })
    .from(users)
    .leftJoin(userRoles, eq(userRoles.userId, users.id));

  const teachers = allUsers.filter((user) => user.role === "teacher" || user.role === "admin");
  const learners = allUsers.filter((user) => user.role === "learner");

  return { teachers, learners };
}

export async function searchAssignableUsersForAdmin(input: {
  courseId: string;
  roleScope: "teacher" | "learner";
  query?: string;
  limit?: number;
}) {
  const parsedCourseId = uuidSchema.safeParse(input.courseId);

  if (!parsedCourseId.success) {
    return [];
  }

  await requireAdminUser();

  const query = input.query?.trim() ?? "";
  const limit = Math.min(Math.max(input.limit ?? 20, 5), 50);

  const alreadyAssigned =
    input.roleScope === "teacher"
      ? await db
          .select({ id: courseTeachers.teacherId })
          .from(courseTeachers)
          .where(eq(courseTeachers.courseId, parsedCourseId.data))
      : await db
          .select({ id: courseEnrollments.learnerId })
          .from(courseEnrollments)
          .where(
            and(
              eq(courseEnrollments.courseId, parsedCourseId.data),
              inArray(courseEnrollments.status, ["active", "completed"])
            )
          );

  const assignedIds = alreadyAssigned.map((item) => item.id);
  const roleFilter =
    input.roleScope === "teacher"
      ? inArray(userRoles.role, ["teacher", "admin"])
      : eq(userRoles.role, "learner");

  if (!roleFilter) {
    return [];
  }

  const filters = [roleFilter];

  if (assignedIds.length > 0) {
    const notAssignedFilter = notInArray(users.id, assignedIds);

    if (notAssignedFilter) {
      filters.push(notAssignedFilter);
    }
  }

  if (query.length > 0) {
    const searchFilter = or(ilike(users.fullName, `%${query}%`), ilike(users.email, `%${query}%`));

    if (searchFilter) {
      filters.push(searchFilter);
    }
  }

  const rows = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
    })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .where(and(...filters))
    .orderBy(users.fullName)
    .limit(limit * 2);

  const deduped = new Map<string, { id: string; fullName: string; email: string }>();

  for (const row of rows) {
    if (!deduped.has(row.id)) {
      deduped.set(row.id, row);
    }
  }

  return Array.from(deduped.values()).slice(0, limit);
}

export async function getAttemptsForCourseMonitoring(courseId: string) {
  const parsed = uuidSchema.safeParse(courseId);

  if (!parsed.success) {
    return [];
  }

  await canAccessCourseByRole(parsed.data);

  return db
    .select({
      attemptId: testAttempts.id,
      testTitle: tests.title,
      learnerName: users.fullName,
      attemptNumber: testAttempts.attemptNumber,
      status: testAttempts.status,
      finalScore: testAttempts.finalScore,
      submittedAt: testAttempts.submittedAt,
    })
    .from(testAttempts)
    .innerJoin(tests, eq(tests.id, testAttempts.testId))
    .innerJoin(users, eq(users.id, testAttempts.learnerId))
    .where(eq(tests.courseId, parsed.data))
    .orderBy(testAttempts.updatedAt);
}

export async function getSubmittedAttemptsForReview(courseId?: string) {
  const user = await requireStaffUser();
  const parsedCourseId = courseId ? uuidSchema.safeParse(courseId) : null;

  if (parsedCourseId && !parsedCourseId.success) {
    return [];
  }

  const rows = isAdmin(user)
    ? await db
        .select({
          attemptId: testAttempts.id,
          testId: tests.id,
          testTitle: tests.title,
          courseId: tests.courseId,
          learnerName: users.fullName,
          status: testAttempts.status,
          attemptNumber: testAttempts.attemptNumber,
          submittedAt: testAttempts.submittedAt,
          finalScore: testAttempts.finalScore,
        })
        .from(testAttempts)
        .innerJoin(tests, eq(tests.id, testAttempts.testId))
        .innerJoin(users, eq(users.id, testAttempts.learnerId))
        .where(eq(testAttempts.status, "submitted"))
        .orderBy(desc(testAttempts.submittedAt))
    : await db
        .select({
          attemptId: testAttempts.id,
          testId: tests.id,
          testTitle: tests.title,
          courseId: tests.courseId,
          learnerName: users.fullName,
          status: testAttempts.status,
          attemptNumber: testAttempts.attemptNumber,
          submittedAt: testAttempts.submittedAt,
          finalScore: testAttempts.finalScore,
        })
        .from(testAttempts)
        .innerJoin(tests, eq(tests.id, testAttempts.testId))
        .innerJoin(users, eq(users.id, testAttempts.learnerId))
        .innerJoin(courseTeachers, eq(courseTeachers.courseId, tests.courseId))
        .where(and(eq(testAttempts.status, "submitted"), eq(courseTeachers.teacherId, user.id)))
        .orderBy(desc(testAttempts.submittedAt));

  if (parsedCourseId?.success) {
    return rows.filter((row) => row.courseId === parsedCourseId.data);
  }

  return rows;
}

export async function getAttemptForReview(attemptId: string) {
  const parsedAttemptId = uuidSchema.safeParse(attemptId);

  if (!parsedAttemptId.success) {
    return null;
  }

  const access = await ensureStaffAccessToAttempt(parsedAttemptId.data);

  if (!access) {
    return null;
  }

  const [meta] = await db
    .select({
      attemptId: testAttempts.id,
      status: testAttempts.status,
      attemptNumber: testAttempts.attemptNumber,
      submittedAt: testAttempts.submittedAt,
      testId: tests.id,
      testTitle: tests.title,
      courseId: tests.courseId,
      learnerName: users.fullName,
      learnerId: users.id,
      finalScore: testAttempts.finalScore,
    })
    .from(testAttempts)
    .innerJoin(tests, eq(tests.id, testAttempts.testId))
    .innerJoin(users, eq(users.id, testAttempts.learnerId))
    .where(eq(testAttempts.id, parsedAttemptId.data))
    .limit(1);

  if (!meta) {
    return null;
  }

  const answers = await db
    .select({
      answerId: testAnswers.id,
      questionId: testQuestions.id,
      prompt: testQuestions.prompt,
      questionType: testQuestions.type,
      checkMode: testQuestions.checkMode,
      maxPoints: testQuestions.points,
      acceptedAnswers: testQuestions.acceptedAnswers,
      answerText: testAnswers.answerText,
      selectedOptionIds: testAnswers.selectedOptionIds,
      orderedOptionIds: testAnswers.orderedOptionIds,
      gradingStatus: testAnswers.gradingStatus,
      autoScore: testAnswers.autoScore,
      manualScore: testAnswers.manualScore,
      finalScore: testAnswers.finalScore,
      teacherFeedback: testAnswers.teacherFeedback,
    })
    .from(testAnswers)
    .innerJoin(testQuestions, eq(testQuestions.id, testAnswers.questionId))
    .where(eq(testAnswers.attemptId, parsedAttemptId.data))
    .orderBy(testQuestions.orderIndex);

  const optionsByQuestion = new Map<string, { id: string; label: string; orderIndex: number }[]>();

  for (const answer of answers) {
    const options = await db
      .select({
        id: questionOptions.id,
        label: questionOptions.label,
        orderIndex: questionOptions.orderIndex,
      })
      .from(questionOptions)
      .where(eq(questionOptions.questionId, answer.questionId))
      .orderBy(questionOptions.orderIndex);

    optionsByQuestion.set(answer.questionId, options);
  }

  return {
    ...meta,
    answers: answers.map((answer) => ({
      ...answer,
      maxPoints: Number(answer.maxPoints),
      autoScore: Number(answer.autoScore ?? 0),
      manualScore: Number(answer.manualScore ?? 0),
      finalScore: Number(answer.finalScore ?? 0),
      options: optionsByQuestion.get(answer.questionId) ?? [],
    })),
  };
}

export async function gradeAnswerManually(input: {
  answerId: string;
  score: number;
  feedback?: string;
}): Promise<ActionResult> {
  const parsedAnswerId = uuidSchema.safeParse(input.answerId);

  if (!parsedAnswerId.success) {
    return { ok: false, message: "Некорректный ответ" };
  }

  const answerRow = await db
    .select({
      answerId: testAnswers.id,
      attemptId: testAnswers.attemptId,
      questionId: testAnswers.questionId,
      maxPoints: testQuestions.points,
      courseId: tests.courseId,
    })
    .from(testAnswers)
    .innerJoin(testQuestions, eq(testQuestions.id, testAnswers.questionId))
    .innerJoin(testAttempts, eq(testAttempts.id, testAnswers.attemptId))
    .innerJoin(tests, eq(tests.id, testAttempts.testId))
    .where(eq(testAnswers.id, parsedAnswerId.data))
    .limit(1);

  const answer = answerRow[0];

  if (!answer) {
    return { ok: false, message: "Ответ не найден" };
  }

  const access = await ensureStaffAccessToAttempt(answer.attemptId);

  if (!access) {
    return { ok: false, message: "Попытка не найдена" };
  }

  const maxPoints = Number(answer.maxPoints);
  const score = Math.max(0, Math.min(maxPoints, input.score));
  const now = new Date();

  await db
    .update(testAnswers)
    .set({
      manualScore: score.toFixed(2),
      finalScore: score.toFixed(2),
      gradingStatus: "teacher_reviewed",
      teacherFeedback: input.feedback?.trim() ? input.feedback.trim() : null,
      gradedBy: access.user.id,
      gradedAt: now,
      updatedAt: now,
    })
    .where(eq(testAnswers.id, parsedAnswerId.data));

  revalidatePath(`/staff/review/${answer.attemptId}`);
  revalidatePath("/staff/review");
  revalidatePath("/staff/monitoring");

  return { ok: true, message: "Оценка сохранена" };
}

export async function finalizeAttemptReview(attemptId: string): Promise<ActionResult> {
  const parsedAttemptId = uuidSchema.safeParse(attemptId);

  if (!parsedAttemptId.success) {
    return { ok: false, message: "Некорректная попытка" };
  }

  const access = await ensureStaffAccessToAttempt(parsedAttemptId.data);

  if (!access) {
    return { ok: false, message: "Попытка не найдена" };
  }

  const answers = await db
    .select({
      gradingStatus: testAnswers.gradingStatus,
      finalScore: testAnswers.finalScore,
      autoScore: testAnswers.autoScore,
    })
    .from(testAnswers)
    .where(eq(testAnswers.attemptId, parsedAttemptId.data));

  if (answers.length === 0) {
    return { ok: false, message: "В попытке нет ответов" };
  }

  const hasPending = answers.some((answer) => answer.gradingStatus === "pending");

  if (hasPending) {
    return { ok: false, message: "Сначала оцените все ответы со статусом pending" };
  }

  const finalScore = answers.reduce((acc, answer) => acc + Number(answer.finalScore ?? 0), 0);
  const autoScore = answers.reduce((acc, answer) => acc + Number(answer.autoScore ?? 0), 0);
  const manualScore = finalScore - autoScore;
  const now = new Date();

  await db
    .update(testAttempts)
    .set({
      status: "graded",
      gradedAt: now,
      checkedBy: access.user.id,
      autoScore: autoScore.toFixed(2),
      manualScore: manualScore.toFixed(2),
      finalScore: finalScore.toFixed(2),
      updatedAt: now,
    })
    .where(eq(testAttempts.id, parsedAttemptId.data));

  revalidatePath(`/staff/review/${parsedAttemptId.data}`);
  revalidatePath("/staff/review");
  revalidatePath("/staff/monitoring");

  return { ok: true, message: "Попытка проверена и завершена" };
}

export async function getOpenAnswersForTeacher(courseId: string) {
  const parsed = uuidSchema.safeParse(courseId);

  if (!parsed.success) {
    return [];
  }

  await canAccessCourseByRole(parsed.data);

  return db
    .select({
      answerId: testAnswers.id,
      learnerName: users.fullName,
      testTitle: tests.title,
      prompt: testQuestions.prompt,
      answerText: testAnswers.answerText,
      gradingStatus: testAnswers.gradingStatus,
    })
    .from(testAnswers)
    .innerJoin(testAttempts, eq(testAttempts.id, testAnswers.attemptId))
    .innerJoin(tests, eq(tests.id, testAttempts.testId))
    .innerJoin(users, eq(users.id, testAttempts.learnerId))
    .innerJoin(testQuestions, eq(testQuestions.id, testAnswers.questionId))
    .where(and(eq(tests.courseId, parsed.data), eq(testQuestions.type, "open_text")));
}
