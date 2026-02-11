import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { authChallenges, passkeyCredentials } from "@/db/schema";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { verifyPasskeyRegistration } from "@/lib/auth/passkeys";
import { requireAccessClaims } from "@/lib/auth/route-guard";

export async function POST(request: NextRequest) {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const { credential, name } = (await request.json()) as {
    credential?: Parameters<typeof verifyPasskeyRegistration>[0]["response"];
    name?: string;
  };

  if (!credential) {
    return errorResponse("VALIDATION_ERROR", "Данные passkey обязательны", 400);
  }

  const challenge = await db.query.authChallenges.findFirst({
    where: and(
      eq(authChallenges.userId, claims.sub),
      eq(authChallenges.type, "passkey_register"),
      isNull(authChallenges.consumedAt),
      gt(authChallenges.expiresAt, new Date())
    ),
    orderBy: [desc(authChallenges.createdAt)],
  });

  if (!challenge) {
    return errorResponse("CHALLENGE_EXPIRED", "Challenge истек", 400);
  }

  const verification = await verifyPasskeyRegistration({
    response: credential,
    expectedChallenge: challenge.challenge,
  });

  if (!verification.verified || !verification.registrationInfo) {
    return errorResponse("INVALID_PASSKEY", "Не удалось подтвердить passkey", 400);
  }

  await db
    .insert(passkeyCredentials)
    .values({
      userId: claims.sub,
      credentialId: credential.id,
      publicKey: Buffer.from(verification.registrationInfo.credential.publicKey).toString(
        "base64"
      ),
      counter: String(verification.registrationInfo.credential.counter),
      deviceType: verification.registrationInfo.credentialDeviceType,
      backedUp: verification.registrationInfo.credentialBackedUp,
      transports: credential.response.transports ?? [],
      name: name?.trim() || "My Passkey",
      lastUsedAt: new Date(),
    })
    .onConflictDoNothing();

  await db
    .update(authChallenges)
    .set({ consumedAt: new Date() })
    .where(eq(authChallenges.id, challenge.id));

  return successResponse({ verified: true });
}
