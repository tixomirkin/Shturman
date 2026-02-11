import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { authChallenges, passkeyCredentials, users } from "@/db/schema";
import { errorResponse, getClientIp, normalizeEmail } from "@/lib/auth/http";
import { createAuthorizedResponse } from "@/lib/auth/login";
import { verifyPasskeyAuthentication } from "@/lib/auth/passkeys";

export async function POST(request: NextRequest) {
  const { email, credential } = (await request.json()) as {
    email?: string;
    credential?: Parameters<typeof verifyPasskeyAuthentication>[0]["response"];
  };

  if (!email || !credential) {
    return errorResponse("VALIDATION_ERROR", "Email и passkey обязательны", 400);
  }

  const emailNorm = normalizeEmail(email);
  const user = await db.query.users.findFirst({
    where: and(sql`lower(${users.email}) = ${emailNorm}`, eq(users.isActive, true)),
  });

  if (!user) {
    return errorResponse("NOT_FOUND", "Пользователь не найден", 404);
  }

  const challenge = await db.query.authChallenges.findFirst({
    where: and(
      eq(authChallenges.userId, user.id),
      eq(authChallenges.type, "passkey_login"),
      isNull(authChallenges.consumedAt),
      gt(authChallenges.expiresAt, new Date())
    ),
    orderBy: [desc(authChallenges.createdAt)],
  });

  if (!challenge) {
    return errorResponse("CHALLENGE_EXPIRED", "Challenge истек", 400);
  }

  const savedCredential = await db.query.passkeyCredentials.findFirst({
    where: and(
      eq(passkeyCredentials.userId, user.id),
      eq(passkeyCredentials.credentialId, credential.id)
    ),
  });

  if (!savedCredential) {
    return errorResponse("INVALID_PASSKEY", "Passkey не найден", 401);
  }

  const verification = await verifyPasskeyAuthentication({
    response: credential,
    expectedChallenge: challenge.challenge,
    credentialId: savedCredential.credentialId,
    credentialPublicKey: savedCredential.publicKey,
    counter: Number(savedCredential.counter),
  });

  if (!verification.verified) {
    return errorResponse("INVALID_PASSKEY", "Не удалось войти с passkey", 401);
  }

  await db
    .update(passkeyCredentials)
    .set({
      counter: String(verification.authenticationInfo.newCounter),
      lastUsedAt: new Date(),
    })
    .where(eq(passkeyCredentials.id, savedCredential.id));

  await db
    .update(authChallenges)
    .set({ consumedAt: new Date() })
    .where(eq(authChallenges.id, challenge.id));

  const response = await createAuthorizedResponse({
    userId: user.id,
    amr: ["passkey"],
    ip: getClientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  if (!response) {
    return errorResponse("USER_NOT_FOUND", "Пользователь не найден", 404);
  }

  return response;
}
