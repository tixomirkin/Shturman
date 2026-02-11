import { and, eq, gte, isNotNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { loginAttempts } from "@/db/schema";

const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS = 5;

type FailureReason =
  | "invalid_credentials"
  | "rate_limited"
  | "invalid_2fa"
  | "invalid_passkey"
  | "inactive_user";

export async function recordLoginAttempt(input: {
  emailNorm: string;
  ip?: string | null;
  success: boolean;
  reason: FailureReason;
}) {
  await db.insert(loginAttempts).values({
    emailNorm: input.emailNorm,
    ip: input.ip ?? null,
    success: input.success,
    reason: input.reason,
  });
}

export async function isRateLimited(input: {
  emailNorm: string;
  ip?: string | null;
}) {
  const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000);

  const [emailCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.emailNorm, input.emailNorm),
        eq(loginAttempts.success, false),
        gte(loginAttempts.createdAt, since)
      )
    );

  let ipCount = 0;

  if (input.ip) {
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(loginAttempts)
      .where(
        and(
          isNotNull(loginAttempts.ip),
          eq(loginAttempts.ip, input.ip),
          eq(loginAttempts.success, false),
          gte(loginAttempts.createdAt, since)
        )
      );

    ipCount = Number(row?.count ?? 0);
  }

  return Number(emailCount?.count ?? 0) >= MAX_ATTEMPTS || ipCount >= MAX_ATTEMPTS;
}
