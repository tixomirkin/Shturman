import type { UserRole } from "@/lib/lms/types";

export const roleLabelMap: Record<UserRole, string> = {
  learner: "Слушатель",
  teacher: "Преподаватель",
  admin: "Администратор",
};

export const courseStatusLabelMap: Record<"draft" | "published" | "archived", string> = {
  draft: "Черновик",
  published: "Опубликован",
  archived: "Архив",
};

export const enrollmentStatusLabelMap: Record<"active" | "completed" | "removed", string> = {
  active: "Активен",
  completed: "Завершен",
  removed: "Удален",
};

export function roleLabel(role: UserRole | string) {
  return roleLabelMap[role as UserRole] ?? role;
}

export function courseStatusLabel(status: "draft" | "published" | "archived" | string) {
  return courseStatusLabelMap[status as "draft" | "published" | "archived"] ?? status;
}

export function enrollmentStatusLabel(status: "active" | "completed" | "removed" | string) {
  return enrollmentStatusLabelMap[status as "active" | "completed" | "removed"] ?? status;
}
