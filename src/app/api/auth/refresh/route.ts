import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { clearAuthCookies, setAccessCookie, setRefreshCookie } from "@/lib/auth/cookies";
import { REFRESH_COOKIE_NAME } from "@/lib/auth/constants";
import { errorResponse } from "@/lib/auth/http";
import { signAccessToken } from "@/lib/auth/jwt";
import { rotateRefreshSession } from "@/lib/auth/session";
import { buildAccessClaims, getUserForAuth } from "@/lib/auth/user-session";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (!refreshToken) {
    return errorResponse("UNAUTHORIZED", "Сессия не найдена", 401);
  }

  const rotated = await rotateRefreshSession({
    token: refreshToken,
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
    userAgent: request.headers.get("user-agent"),
  });

  if (!rotated) {
    const response = errorResponse("UNAUTHORIZED", "Сессия недействительна", 401);
    clearAuthCookies(response);
    return response;
  }

  const authUser = await getUserForAuth(rotated.userId);

  if (!authUser) {
    const response = errorResponse("UNAUTHORIZED", "Пользователь не найден", 401);
    clearAuthCookies(response);
    return response;
  }

  const accessToken = await signAccessToken(
    buildAccessClaims({
      userId: authUser.user.id,
      email: authUser.user.email,
      roles: authUser.roles,
      amr: ["pwd"],
    })
  );

  const response = NextResponse.json({ ok: true, data: { refreshed: true } });
  setAccessCookie(response, accessToken);
  setRefreshCookie(response, rotated.token);
  return response;
}
