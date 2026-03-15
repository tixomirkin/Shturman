import { and, count, eq } from "drizzle-orm";
import { cookies } from "next/headers";

import { db } from "@/db";
import { passkeyCredentials, userRoles, users } from "@/db/schema";
import { ACCESS_COOKIE_NAME } from "@/lib/auth/constants";
import { verifyAccessToken } from "@/lib/auth/jwt";
import type { AuthUser } from "@/lib/auth/types";

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    const claims = await verifyAccessToken(token);

    const user = await db.query.users.findFirst({
      where: and(eq(users.id, claims.sub), eq(users.isActive, true)),
    });

    if (!user) {
      return null;
    }

    const roles = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, user.id));

    const [passkeyCount] = await db
      .select({ count: count() })
      .from(passkeyCredentials)
      .where(eq(passkeyCredentials.userId, user.id));

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl ? `/api/avatars/${user.id}` : null,
      roles: roles.map((role) => role.role),
      security: {
        twoFactorEnabled: user.twoFactorEnabled,
        passkeysCount: Number(passkeyCount?.count ?? 0),
      },
    };
  } catch {
    return null;
  }
}
