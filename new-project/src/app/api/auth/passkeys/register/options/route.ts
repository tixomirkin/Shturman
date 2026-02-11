import { eq } from "drizzle-orm";

import { db } from "@/db";
import { authChallenges, passkeyCredentials } from "@/db/schema";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { generatePasskeyRegistrationOptions } from "@/lib/auth/passkeys";
import { requireAccessClaims } from "@/lib/auth/route-guard";

export async function POST() {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const credentials = await db
    .select({ credentialId: passkeyCredentials.credentialId })
    .from(passkeyCredentials)
    .where(eq(passkeyCredentials.userId, claims.sub));

  const options = await generatePasskeyRegistrationOptions({
    userId: claims.sub,
    email: claims.email,
    existingCredentialIds: credentials.map((row) => row.credentialId),
  });

  await db.insert(authChallenges).values({
    userId: claims.sub,
    type: "passkey_register",
    challenge: options.challenge,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });

  return successResponse(options);
}
