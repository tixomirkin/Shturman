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

export function roleLabel(role: UserRole | string) {
  return roleLabelMap[role as UserRole] ?? role;
}

export function courseStatusLabel(status: "draft" | "published" | "archived" | string) {
  return courseStatusLabelMap[status as "draft" | "published" | "archived"] ?? status;
}
