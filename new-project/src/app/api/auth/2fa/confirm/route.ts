import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { totpSecrets, users } from "@/db/schema";
import { decryptText } from "@/lib/auth/crypto";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { requireAccessClaims } from "@/lib/auth/route-guard";
import { verifyTotpToken } from "@/lib/auth/totp";

export async function POST(request: NextRequest) {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const { code } = (await request.json()) as { code?: string };

  if (!code) {
    return errorResponse("VALIDATION_ERROR", "Код обязателен", 400);
  }

  const row = await db.query.totpSecrets.findFirst({
    where: eq(totpSecrets.userId, claims.sub),
  });

  if (!row) {
    return errorResponse("NOT_FOUND", "2FA не настроен", 404);
  }

  const isValid = verifyTotpToken(code, decryptText(row.secretEncrypted));

  if (!isValid) {
    return errorResponse("INVALID_2FA", "Неверный код", 401);
  }

  await db
    .update(users)
    .set({ twoFactorEnabled: true, twoFactorConfirmedAt: new Date() })
    .where(and(eq(users.id, claims.sub), eq(users.isActive, true)));

  return successResponse({ enabled: true });
}
