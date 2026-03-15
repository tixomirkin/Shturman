import { and, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/db";
import { courseEnrollments, courseTeachers } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { isAdmin, isLearner, isStaff, isTeacher } from "@/lib/lms/permissions";

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/auth/sign-in");
  }

  return user;
}

export async function requireLearnerUser() {
  const user = await requireUser();

  if (!isLearner(user)) {
    redirect("/");
  }

  return user;
}

export async function requireStaffUser() {
  const user = await requireUser();

  if (!isStaff(user)) {
    redirect("/");
  }

  return user;
}

export async function requireAdminUser() {
  const user = await requireUser();

  if (!isAdmin(user)) {
    redirect("/staff/dashboard");
  }

  return user;
}

export async function requireCourseStaffAccess(courseId: string) {
  const user = await requireStaffUser();

  if (isAdmin(user)) {
    return user;
  }

  if (!isTeacher(user)) {
    redirect("/staff/courses");
  }

  const assignment = await db.query.courseTeachers.findFirst({
    where: and(eq(courseTeachers.courseId, courseId), eq(courseTeachers.teacherId, user.id)),
  });

  if (!assignment) {
    redirect("/staff/courses");
  }

  return user;
}

export async function requireCourseLearnerAccess(courseId: string) {
  const user = await requireLearnerUser();

  const enrollment = await db.query.courseEnrollments.findFirst({
    where: and(
      eq(courseEnrollments.courseId, courseId),
      eq(courseEnrollments.learnerId, user.id),
      inArray(courseEnrollments.status, ["active", "completed"])
    ),
  });

  if (!enrollment) {
    redirect("/learner/courses");
  }

  return { user, enrollment };
}
