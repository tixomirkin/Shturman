import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { verifyPassword } from "@/lib/auth/password";
import { requireAccessClaims } from "@/lib/auth/route-guard";

export async function POST(request: NextRequest) {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const { password } = (await request.json()) as { password?: string };

  if (!password) {
    return errorResponse("VALIDATION_ERROR", "Пароль обязателен", 400);
  }

  const user = await db.query.users.findFirst({
    where: and(eq(users.id, claims.sub), eq(users.isActive, true)),
  });

  if (!user?.passwordHash) {
    return errorResponse("INVALID_CREDENTIALS", "Неверный пароль", 401);
  }

  const ok = await verifyPassword(password, user.passwordHash);

  if (!ok) {
    return errorResponse("INVALID_CREDENTIALS", "Неверный пароль", 401);
  }

  await db
    .update(users)
    .set({ twoFactorEnabled: false, twoFactorConfirmedAt: null })
    .where(eq(users.id, claims.sub));

  return successResponse({ enabled: false });
}
