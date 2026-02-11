import { NextRequest, NextResponse } from "next/server";

export function errorResponse(code: string, message: string, status = 400) {
  return NextResponse.json({ ok: false, code, message }, { status });
}

export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function unauthorizedResponse(message = "Требуется авторизация") {
  return errorResponse("UNAUTHORIZED", message, 401);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getClientIp(request: NextRequest): string | null {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}

export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const origin = request.headers.get("origin");

  if (!origin) {
    return null;
  }

  if (origin !== request.nextUrl.origin) {
    return errorResponse("INVALID_ORIGIN", "Недопустимый источник запроса", 403);
  }

  return null;
}
