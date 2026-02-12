import { and, eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { authChallenges, passkeyCredentials, users } from "@/db/schema";
import { errorResponse, normalizeEmail, successResponse } from "@/lib/auth/http";
import { generatePasskeyAuthenticationOptions } from "@/lib/auth/passkeys";

export async function POST(request: NextRequest) {
  const { email } = (await request.json()) as { email?: string };

  if (!email) {
    return errorResponse("VALIDATION_ERROR", "Email обязателен", 400);
  }

  const emailNorm = normalizeEmail(email);
  const user = await db.query.users.findFirst({
    where: and(sql`lower(${users.email}) = ${emailNorm}`, eq(users.isActive, true)),
  });

  if (!user) {
    return errorResponse("NOT_FOUND", "Пользователь не найден", 404);
  }

  const credentials = await db
    .select({ credentialId: passkeyCredentials.credentialId })
    .from(passkeyCredentials)
    .where(eq(passkeyCredentials.userId, user.id));

  if (credentials.length === 0) {
    return errorResponse("NOT_FOUND", "У пользователя нет passkeys", 404);
  }

  const options = await generatePasskeyAuthenticationOptions({
    credentialIds: credentials.map((item) => item.credentialId),
  });

  await db.insert(authChallenges).values({
    userId: user.id,
    type: "passkey_login",
    challenge: options.challenge,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });

  return successResponse(options);
}
