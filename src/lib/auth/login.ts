import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { setAccessCookie, setRefreshCookie } from "@/lib/auth/cookies";
import { signAccessToken } from "@/lib/auth/jwt";
import { createRefreshSession } from "@/lib/auth/session";
import { buildAccessClaims, getUserForAuth } from "@/lib/auth/user-session";

export async function createAuthorizedResponse(input: {
  userId: string;
  amr: ("pwd" | "totp" | "passkey")[];
  ip?: string | null;
  userAgent?: string | null;
}) {
  const authUser = await getUserForAuth(input.userId);

  if (!authUser) {
    return null;
  }

  const accessToken = await signAccessToken(
    buildAccessClaims({
      userId: authUser.user.id,
      email: authUser.user.email,
      roles: authUser.roles,
      amr: input.amr,
    })
  );

  const refreshToken = await createRefreshSession({
    userId: authUser.user.id,
    ip: input.ip,
    userAgent: input.userAgent,
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.id, authUser.user.id));

  const response = NextResponse.json({ ok: true, data: { requires2fa: false } });

  setAccessCookie(response, accessToken);
  setRefreshCookie(response, refreshToken);

  return response;
}
