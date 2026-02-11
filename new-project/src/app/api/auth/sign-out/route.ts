import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { clearAuthCookies } from "@/lib/auth/cookies";
import { REFRESH_COOKIE_NAME } from "@/lib/auth/constants";
import { revokeRefreshSessionByToken } from "@/lib/auth/session";

export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  await revokeRefreshSessionByToken(refreshToken);

  const response = NextResponse.json({ ok: true, data: { signedOut: true } });
  clearAuthCookies(response);

  return response;
}
