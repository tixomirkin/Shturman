import { and, eq, gt, isNull } from "drizzle-orm";

import { db } from "@/db";
import { authRefreshTokens } from "@/db/schema";
import { REFRESH_TTL_DAYS } from "@/lib/auth/constants";
import { randomToken, sha256Hex } from "@/lib/auth/crypto";

function getExpiryDate() {
  return new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export async function createRefreshSession(input: {
  userId: string;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const token = randomToken();

  await db.insert(authRefreshTokens).values({
    userId: input.userId,
    tokenHash: sha256Hex(token),
    expiresAt: getExpiryDate(),
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
  });

  return token;
}

export async function rotateRefreshSession(input: {
  token: string;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const tokenHash = sha256Hex(input.token);

  const current = await db.query.authRefreshTokens.findFirst({
    where: and(
      eq(authRefreshTokens.tokenHash, tokenHash),
      isNull(authRefreshTokens.revokedAt),
      gt(authRefreshTokens.expiresAt, new Date())
    ),
  });

  if (!current) {
    return null;
  }

  await db
    .update(authRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(authRefreshTokens.id, current.id));

  const nextToken = await createRefreshSession({
    userId: current.userId,
    ip: input.ip,
    userAgent: input.userAgent,
  });

  return { userId: current.userId, token: nextToken };
}

export async function revokeRefreshSessionByToken(token?: string | null) {
  if (!token) {
    return;
  }

  const tokenHash = sha256Hex(token);

  await db
    .update(authRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(authRefreshTokens.tokenHash, tokenHash), isNull(authRefreshTokens.revokedAt)));
}
