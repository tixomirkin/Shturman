import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { totpSecrets } from "@/db/schema";
import { clearTwoFactorCookie } from "@/lib/auth/cookies";
import { TWO_FACTOR_COOKIE_NAME } from "@/lib/auth/constants";
import { decryptText } from "@/lib/auth/crypto";
import { errorResponse, getClientIp } from "@/lib/auth/http";
import { verifyTwoFactorToken } from "@/lib/auth/jwt";
import { createAuthorizedResponse } from "@/lib/auth/login";
import { verifyTotpToken } from "@/lib/auth/totp";

export async function POST(request: NextRequest) {
  const { code } = (await request.json()) as { code?: string };

  if (!code) {
    return errorResponse("VALIDATION_ERROR", "Код обязателен", 400);
  }

  const cookieStore = await cookies();
  const twoFactorToken = cookieStore.get(TWO_FACTOR_COOKIE_NAME)?.value;

  if (!twoFactorToken) {
    return errorResponse("UNAUTHORIZED", "Сессия 2FA не найдена", 401);
  }

  let claims;

  try {
    claims = await verifyTwoFactorToken(twoFactorToken);
  } catch {
    return errorResponse("UNAUTHORIZED", "Сессия 2FA истекла", 401);
  }

  const secretRow = await db.query.totpSecrets.findFirst({
    where: eq(totpSecrets.userId, claims.sub),
  });

  if (!secretRow) {
    return errorResponse("NOT_FOUND", "2FA не настроен", 404);
  }

  const valid = verifyTotpToken(code, decryptText(secretRow.secretEncrypted));

  if (!valid) {
    return errorResponse("INVALID_2FA", "Неверный код", 401);
  }

  const response = await createAuthorizedResponse({
    userId: claims.sub,
    amr: ["pwd", "totp"],
    ip: getClientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  if (!response) {
    return errorResponse("USER_NOT_FOUND", "Пользователь не найден", 404);
  }

  clearTwoFactorCookie(response);

  return response;
}
