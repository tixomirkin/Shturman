import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { setTwoFactorCookie } from "@/lib/auth/cookies";
import { errorResponse, getClientIp, normalizeEmail } from "@/lib/auth/http";
import { signTwoFactorToken } from "@/lib/auth/jwt";
import { createAuthorizedResponse } from "@/lib/auth/login";
import { isRateLimited, recordLoginAttempt } from "@/lib/auth/rate-limit";
import { verifyPassword } from "@/lib/auth/password";
import { getUserForAuth } from "@/lib/auth/user-session";

export async function POST(request: NextRequest) {
  const { email, password } = (await request.json()) as {
    email?: string;
    password?: string;
  };

  if (!email || !password) {
    return errorResponse("VALIDATION_ERROR", "Email и пароль обязательны", 400);
  }

  const emailNorm = normalizeEmail(email);
  const ip = getClientIp(request);

  if (await isRateLimited({ emailNorm, ip })) {
    await recordLoginAttempt({
      emailNorm,
      ip,
      success: false,
      reason: "rate_limited",
    });

    return errorResponse("RATE_LIMITED", "Слишком много попыток входа", 429);
  }

  const user = await db.query.users.findFirst({
    where: and(sql`lower(${users.email}) = ${emailNorm}`, eq(users.isActive, true)),
  });

  if (!user?.passwordHash) {
    await recordLoginAttempt({
      emailNorm,
      ip,
      success: false,
      reason: "invalid_credentials",
    });

    return errorResponse("INVALID_CREDENTIALS", "Неверный email или пароль", 401);
  }

  const validPassword = await verifyPassword(password, user.passwordHash);

  if (!validPassword) {
    await recordLoginAttempt({
      emailNorm,
      ip,
      success: false,
      reason: "invalid_credentials",
    });

    return errorResponse("INVALID_CREDENTIALS", "Неверный email или пароль", 401);
  }

  const authUser = await getUserForAuth(user.id);

  if (!authUser) {
    return errorResponse("USER_NOT_FOUND", "Пользователь не найден", 404);
  }

  await recordLoginAttempt({
    emailNorm,
    ip,
    success: true,
    reason: "invalid_credentials",
  });

  if (authUser.user.twoFactorEnabled) {
    const twoFactorToken = await signTwoFactorToken({
      sub: authUser.user.id,
      email: authUser.user.email,
      roles: authUser.roles,
      amr: ["pwd"],
    });

    const response = NextResponse.json({
      ok: true,
      data: { requires2fa: true },
    });

    setTwoFactorCookie(response, twoFactorToken);

    return response;
  }

  const response = await createAuthorizedResponse({
    userId: authUser.user.id,
    amr: ["pwd"],
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  if (!response) {
    return errorResponse("USER_NOT_FOUND", "Пользователь не найден", 404);
  }

  return response;
}
