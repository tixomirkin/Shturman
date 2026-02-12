import type { AuthUser } from "@/lib/auth/types";

export function hasRole(user: AuthUser | null, role: "learner" | "teacher" | "admin") {
  return Boolean(user?.roles.includes(role));
}

export function isAdmin(user: AuthUser | null) {
  return hasRole(user, "admin");
}

export function isTeacher(user: AuthUser | null) {
  return hasRole(user, "teacher");
}

export function isLearner(user: AuthUser | null) {
  return hasRole(user, "learner");
}

export function isStaff(user: AuthUser | null) {
  return isAdmin(user) || isTeacher(user);
}
