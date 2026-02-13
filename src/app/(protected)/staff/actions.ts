"use server";

import { and, count, eq, ilike, inArray, notInArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import {
  courseContentOrder,
  courseEnrollments,
  courseTeachers,
  courses,
  lectures,
  questionOptions,
  questionValidationRules,
  testAnswers,
  testAttempts,
  testQuestions,
  tests,
  userRoles,
  users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { requireAdminUser, requireCourseStaffAccess, requireStaffUser } from "@/lib/lms/guards";
import { isAdmin } from "@/lib/lms/permissions";
import type {
  ActionResult,
  CourseContentBlock,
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

  revalidatePath(`/staff/courses/${parsed.data.courseId}`);
  revalidatePath("/staff/monitoring");

  return { ok: true, message: "Слушатель зачислен" };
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

export async function upsertTest(input: {
  courseId: string;
  testId?: string;
  lectureId?: string;
  title: string;
  description?: string;
  instructionsMarkdown?: string;
  orderIndex?: number;
  maxAttempts: number;
  gradingMode: "automatic" | "semi_automatic" | "manual";
  openQuestionCheckMode: "ai" | "teacher";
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
        gradingMode: parsed.data.gradingMode,
        openQuestionCheckMode: parsed.data.openQuestionCheckMode,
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
        gradingMode: parsed.data.gradingMode,
        openQuestionCheckMode: parsed.data.openQuestionCheckMode,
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
  type: "single_choice" | "multiple_choice" | "ordering" | "open_text" | "one_word";
  prompt: string;
  points: number;
  orderIndex: number;
  optionsJson?: string;
  acceptedAnswersJson?: string;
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

  let questionId = parsed.data.questionId;

  if (parsed.data.questionId) {
    await db
      .update(testQuestions)
      .set({
        type: parsed.data.type,
        prompt: parsed.data.prompt,
        points: parsed.data.points.toFixed(2),
        orderIndex: parsed.data.orderIndex,
        updatedAt: now,
      })
      .where(and(eq(testQuestions.id, parsed.data.questionId), eq(testQuestions.testId, parsed.data.testId)));
  } else {
    const [createdQuestion] = await db
      .insert(testQuestions)
      .values({
        testId: parsed.data.testId,
        type: parsed.data.type,
        prompt: parsed.data.prompt,
        points: parsed.data.points.toFixed(2),
        orderIndex: parsed.data.orderIndex,
      })
      .returning({ id: testQuestions.id });

    questionId = createdQuestion.id;
  }

  if (!questionId) {
    return { ok: false, message: "Не удалось сохранить вопрос" };
  }

  if (["single_choice", "multiple_choice", "ordering"].includes(parsed.data.type)) {
    const options = parsed.data.optionsJson ? JSON.parse(parsed.data.optionsJson) : [];

    if (Array.isArray(options) && options.length > 0) {
      await db.delete(questionOptions).where(eq(questionOptions.questionId, questionId));

      await db.insert(questionOptions).values(
        options.map((option: { label: string; isCorrect?: boolean }, index: number) => ({
          questionId,
          label: option.label,
          value: option.label,
          isCorrect: Boolean(option.isCorrect),
          orderIndex: index + 1,
        }))
      );
    }
  }

  if (["one_word", "open_text"].includes(parsed.data.type)) {
    const acceptedAnswers = parsed.data.acceptedAnswersJson
      ? (JSON.parse(parsed.data.acceptedAnswersJson) as string[])
      : [];

    await db
      .insert(questionValidationRules)
      .values({
        questionId,
        caseSensitive: false,
        acceptedAnswers,
        aiRubric: null,
      })
      .onConflictDoUpdate({
        target: [questionValidationRules.questionId],
        set: {
          acceptedAnswers,
          updatedAt: now,
        },
      });
  }

  revalidatePath(`/staff/courses/${test.courseId}/tests`);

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
    .select({ id: users.id, fullName: users.fullName, email: users.email })
    .from(courseTeachers)
    .innerJoin(users, eq(users.id, courseTeachers.teacherId))
    .where(eq(courseTeachers.courseId, course.id));

  const learners = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email, status: courseEnrollments.status })
    .from(courseEnrollments)
    .innerJoin(users, eq(users.id, courseEnrollments.learnerId))
    .where(eq(courseEnrollments.courseId, course.id));

  return { course, teachers, learners };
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

  return db.query.lectures.findFirst({
    where: and(eq(lectures.courseId, parsedCourseId.data), eq(lectures.id, parsedLectureId.data)),
  });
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
      orderIndex: tests.orderIndex,
      isPublished: tests.isPublished,
      maxAttempts: tests.maxAttempts,
      gradingMode: tests.gradingMode,
      openQuestionCheckMode: tests.openQuestionCheckMode,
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
          .where(eq(courseEnrollments.courseId, parsedCourseId.data));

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
